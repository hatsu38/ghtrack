// gh-pages に溜めた per-run ファイルから、基準ブランチの run とこの PR の run を集める。
import * as core from "@actions/core";
import type * as github from "@actions/github";
import { workflowDir } from "../manifest";
import type { Entry } from "../types";
import { parseWorkflowIndex, workflowIndexPath } from "../workflow-index";
import { isHealthyRun } from "./stats";

type Octokit = ReturnType<typeof github.getOctokit>;

// 1 日数百 run の repo でも API 呼び出しが膨らみすぎないよう、読むファイル数に上限を設ける。
const MAX_FILES_TO_SCAN = 200;
const FETCH_CONCURRENCY = 10;
const PR_EVENTS = new Set(["pull_request", "pull_request_target"]);

export interface LoadHistoryArgs {
  octokit: Octokit;
  owner: string;
  repo: string;
  ghPagesBranch: string;
  trackName: string;
  current: Entry;
  baselineBranch: string;
  prBranch: string | null;
  baselineLimit: number;
}

export interface History {
  baseline: Entry[];
  prRuns: Entry[];
}

export async function loadHistory(args: LoadHistoryArgs): Promise<History> {
  const indexText = await readText(args, workflowIndexPath(args.trackName));
  if (indexText === null) return { baseline: [], prRuns: [] };

  const candidates = parseWorkflowIndex(indexText)
    .runs.filter(
      (r) => !(r.run_id === args.current.run_id && r.run_attempt === args.current.run_attempt),
    )
    .sort((a, b) => b.run_id - a.run_id || b.run_attempt - a.run_attempt)
    .slice(0, MAX_FILES_TO_SCAN);

  const baseline: Entry[] = [];
  const prRuns: Entry[] = [];
  for (let i = 0; i < candidates.length; i += FETCH_CONCURRENCY) {
    if (baseline.length >= args.baselineLimit) break;
    const batch = candidates.slice(i, i + FETCH_CONCURRENCY);
    const entries = await Promise.all(
      batch.map((r) =>
        readEntry(args, `${workflowDir(args.trackName)}/${r.date}/${r.run_id}-${r.run_attempt}.json`),
      ),
    );
    for (const entry of entries) {
      if (entry === null) continue;
      if (isBaselineRun(entry, args.baselineBranch) && baseline.length < args.baselineLimit) {
        baseline.push(entry);
      } else if (args.prBranch !== null && isPrRun(entry, args.prBranch)) {
        prRuns.push(entry);
      }
    }
  }
  core.info(`PR report: ${baseline.length} baseline run(s), ${prRuns.length} earlier PR run(s).`);
  return { baseline, prRuns };
}

function isBaselineRun(entry: Entry, baselineBranch: string): boolean {
  return entry.branch === baselineBranch && !PR_EVENTS.has(entry.event) && isHealthyRun(entry);
}

function isPrRun(entry: Entry, prBranch: string): boolean {
  return entry.branch === prBranch && PR_EVENTS.has(entry.event);
}

async function readEntry(args: LoadHistoryArgs, path: string): Promise<Entry | null> {
  try {
    const text = await readText(args, path);
    if (text === null) return null;
    const parsed: unknown = JSON.parse(text);
    return isEntry(parsed) ? parsed : null;
  } catch (err) {
    core.debug(`PR report: skipped ${path}: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

async function readText(args: LoadHistoryArgs, path: string): Promise<string | null> {
  try {
    const res = await args.octokit.rest.repos.getContent({
      owner: args.owner,
      repo: args.repo,
      path,
      ref: args.ghPagesBranch,
    });
    if (Array.isArray(res.data) || res.data.type !== "file" || typeof res.data.content !== "string") {
      return null;
    }
    return Buffer.from(res.data.content, "base64").toString("utf-8");
  } catch (err) {
    if (err && typeof err === "object" && "status" in err && err.status === 404) return null;
    throw err;
  }
}

function isEntry(value: unknown): value is Entry {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.run_id === "number" &&
    typeof v.run_attempt === "number" &&
    typeof v.date === "number" &&
    typeof v.event === "string" &&
    Array.isArray(v.jobs)
  );
}
