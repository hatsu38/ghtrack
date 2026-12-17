// PR の run と基準ブランチの run を比べて描画用モデルを作る純粋関数群。
// I/O を持たないので tests/ から直接読み込んで検証する。
import type { Entry, JobEntry } from "../types";
import type {
  Comparison,
  HistoryPoint,
  JobRow,
  ReportMeta,
  ReportModel,
  StepRow,
  Verdict,
} from "./model";

// この幅に収まる差は「変化なし」とみなす。runner の揺らぎで色が付かないようにするため。
const SAME_THRESHOLD_SEC = 3;
const SAME_THRESHOLD_PERCENT = 5;
const UNHEALTHY_CONCLUSIONS = new Set([
  "failure",
  "cancelled",
  "timed_out",
  "action_required",
  "startup_failure",
]);

type MaybeNumber = number | null | undefined;

export function median(values: ReadonlyArray<MaybeNumber>): number | null {
  const nums = values
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (nums.length === 0) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 === 0 ? (nums[mid - 1] + nums[mid]) / 2 : nums[mid];
}

export function compare(
  current: MaybeNumber,
  baselineValues: ReadonlyArray<MaybeNumber>,
  { present = true }: { present?: boolean } = {},
): Comparison {
  const baselineMedian = median(baselineValues);
  const baselineCount = baselineValues.filter(
    (v) => typeof v === "number" && Number.isFinite(v),
  ).length;
  const value = typeof current === "number" && Number.isFinite(current) ? current : null;
  const base = { current: value, baselineMedian, baselineCount };

  if (!present) return { ...base, delta: null, verdict: "missing" };
  if (value === null) return { ...base, delta: null, verdict: "pending" };
  if (baselineMedian === null) return { ...base, delta: null, verdict: "new" };

  const absolute = value - baselineMedian;
  const percent = baselineMedian === 0 ? null : (absolute / baselineMedian) * 100;
  return { ...base, delta: { absolute, percent }, verdict: verdictOf(absolute, percent) };
}

function verdictOf(absolute: number, percent: number | null): Verdict {
  const smallAbsolute = Math.abs(absolute) < SAME_THRESHOLD_SEC;
  const smallPercent = percent !== null && Math.abs(percent) < SAME_THRESHOLD_PERCENT;
  if (smallAbsolute || smallPercent) return "same";
  return absolute > 0 ? "slower" : "faster";
}

// 失敗やキャンセルを含む run は所要時間が極端に振れるので基準から外す。
export function isHealthyRun(entry: Entry): boolean {
  if (typeof entry.total_duration_sec !== "number") return false;
  return entry.jobs.every((job) => !UNHEALTHY_CONCLUSIONS.has(job.conclusion ?? ""));
}

export function runnerTimeSec(entry: Entry): number | null {
  const durations = entry.jobs
    .map((job) => job.duration_sec)
    .filter((v): v is number => typeof v === "number");
  return durations.length === 0 ? null : durations.reduce((sum, v) => sum + v, 0);
}

export interface BuildReportArgs {
  current: Entry;
  baseline: ReadonlyArray<Entry>;
  prRuns: ReadonlyArray<Entry>;
  meta: ReportMeta;
}

export function buildReportModel({ current, baseline, prRuns, meta }: BuildReportArgs): ReportModel {
  const healthy = [...baseline].filter(isHealthyRun).sort((a, b) => a.date - b.date);
  return {
    meta,
    total: compare(current.total_duration_sec, healthy.map((e) => e.total_duration_sec)),
    runnerTime: compare(runnerTimeSec(current), healthy.map(runnerTimeSec)),
    baselineTotals: healthy.map((e) => e.total_duration_sec as number),
    jobs: buildJobRows(current, healthy),
    history: buildHistory(current, prRuns),
  };
}

function buildJobRows(current: Entry, healthy: ReadonlyArray<Entry>): JobRow[] {
  // 未完了の job (ghtrack 自身を動かしている job など) は比べようがないので出さない。
  const currentRows = current.jobs
    .filter((job) => job.duration_sec !== null)
    .map((job) => jobRow(job, healthy));
  const currentNames = new Set(current.jobs.map((job) => job.name));
  // 最新の基準 run にあってこの run に無い job は「消えた job」として末尾に出す。
  const latest = healthy[healthy.length - 1];
  const missingRows = (latest?.jobs ?? [])
    .filter((job) => !currentNames.has(job.name))
    .map((job) => ({
      name: job.name,
      conclusion: null,
      steps: [],
      ...compare(null, baselineJobs(healthy, job.name).map((j) => j.duration_sec), { present: false }),
    }));
  return [...currentRows, ...missingRows];
}

function jobRow(job: JobEntry, healthy: ReadonlyArray<Entry>): JobRow {
  const baseJobs = baselineJobs(healthy, job.name);
  const steps: StepRow[] = job.steps.map((step) => ({
    name: step.name,
    ...compare(
      step.duration_sec,
      baseJobs.map((j) => j.steps.find((s) => s.name === step.name)?.duration_sec),
    ),
  }));
  return {
    name: job.name,
    conclusion: job.conclusion,
    steps,
    ...compare(job.duration_sec, baseJobs.map((j) => j.duration_sec)),
  };
}

function baselineJobs(healthy: ReadonlyArray<Entry>, name: string): JobEntry[] {
  return healthy.flatMap((entry) => entry.jobs.filter((job) => job.name === name));
}

function buildHistory(current: Entry, prRuns: ReadonlyArray<Entry>): HistoryPoint[] {
  const isCurrent = (e: Entry) =>
    e.run_id === current.run_id && e.run_attempt === current.run_attempt;
  const others = prRuns.filter((e) => !isCurrent(e));
  return [...others, current]
    .sort((a, b) => a.date - b.date)
    .map((e) => ({
      runId: e.run_id,
      runAttempt: e.run_attempt,
      date: e.date,
      totalSec: e.total_duration_sec,
      isCurrent: isCurrent(e),
    }));
}
