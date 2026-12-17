// pull_request の run で、所要時間レポートを PR の Artifacts タブへ公開する。
// レポートは付加機能なので、ここで起きた失敗は warning に留めて job を落とさない。
import * as core from "@actions/core";
import type * as github from "@actions/github";
import type { Entry, Inputs } from "../types";
import { loadHistory } from "./history";
import type { ReportMeta } from "./model";
import { renderReportHtml } from "./render";
import { buildReportModel } from "./stats";

type Octokit = ReturnType<typeof github.getOctokit>;
type Context = typeof github.context;

export const BASELINE_RUN_LIMIT = 20;
export const ARTIFACT_TYPE_HTML = "embedded_html";

export interface PublishPrReportArgs {
  octokit: Octokit;
  owner: string;
  repo: string;
  inputs: Inputs;
  entry: Entry;
  context: Context;
}

interface PullRequestPayload {
  number: number;
  head: { sha: string; ref: string };
}

export async function publishPrReport(args: PublishPrReportArgs): Promise<void> {
  const pr = pullRequestOf(args.context);
  if (pr === null) {
    core.info("PR report: skipped (not a pull_request run).");
    return;
  }
  try {
    const html = await buildHtml(args, pr);
    const name = artifactName(args.inputs.trackName);
    await args.octokit.request("PUT /repos/{owner}/{repo}/pulls/{pull_number}/artifacts/{name}", {
      owner: args.owner,
      repo: args.repo,
      pull_number: pr.number,
      name,
      type: ARTIFACT_TYPE_HTML,
      commit_oid: pr.head.sha,
      body: html,
    });
    core.info(`PR report: published "${name}" to PR #${pr.number}.`);
  } catch (err) {
    core.warning(`PR report was not published: ${describeError(err)}`);
  }
}

async function buildHtml(args: PublishPrReportArgs, pr: PullRequestPayload): Promise<string> {
  const baselineBranch = args.inputs.baselineBranch ?? defaultBranchOf(args.context) ?? "main";
  const history = await loadHistory({
    octokit: args.octokit,
    owner: args.owner,
    repo: args.repo,
    ghPagesBranch: args.inputs.ghPagesBranch,
    trackName: args.inputs.trackName,
    current: args.entry,
    baselineBranch,
    prBranch: pr.head.ref,
    baselineLimit: BASELINE_RUN_LIMIT,
  });
  const meta: ReportMeta = {
    serverUrl: args.context.serverUrl,
    owner: args.owner,
    repo: args.repo,
    prNumber: pr.number,
    headSha: pr.head.sha,
    trackName: args.inputs.trackName,
    workflow: args.entry.workflow,
    runId: args.entry.run_id,
    runAttempt: args.entry.run_attempt,
    baselineBranch,
    baselineLimit: BASELINE_RUN_LIMIT,
    dashboardUrl: args.inputs.dashboardUrl ?? (await pagesUrlOf(args)),
    generatedAt: Date.now(),
    language: args.inputs.reportLanguage,
  };
  return renderReportHtml(
    buildReportModel({ current: args.entry, baseline: history.baseline, prRuns: history.prRuns, meta }),
  );
}

// 同じ名前で PUT すると上書きされる。push のたびに最新の head commit の内容へ置き換わる。
export function artifactName(trackName: string): string {
  return `ghtrack-${trackName}`;
}

function pullRequestOf(context: Context): PullRequestPayload | null {
  if (context.eventName !== "pull_request" && context.eventName !== "pull_request_target") {
    return null;
  }
  const pr = (context.payload as { pull_request?: Partial<PullRequestPayload> }).pull_request;
  if (
    typeof pr?.number !== "number" ||
    typeof pr.head?.sha !== "string" ||
    typeof pr.head?.ref !== "string"
  ) {
    return null;
  }
  return { number: pr.number, head: { sha: pr.head.sha, ref: pr.head.ref } };
}

function defaultBranchOf(context: Context): string | null {
  const branch = (context.payload as { repository?: { default_branch?: unknown } }).repository
    ?.default_branch;
  return typeof branch === "string" && branch !== "" ? branch : null;
}

// Pages の URL が取れれば「ダッシュボードへ」リンクを出す。権限不足などで取れなければ出さない。
async function pagesUrlOf(args: PublishPrReportArgs): Promise<string | null> {
  try {
    const res = await args.octokit.rest.repos.getPages({ owner: args.owner, repo: args.repo });
    return typeof res.data.html_url === "string" ? res.data.html_url : null;
  } catch {
    return null;
  }
}

function describeError(err: unknown): string {
  const status =
    err && typeof err === "object" && "status" in err && typeof err.status === "number"
      ? err.status
      : null;
  const message = err instanceof Error ? err.message : String(err);
  if (status === 403) {
    return `${message} (grant \`pull-requests: write\` to the job that runs ghtrack)`;
  }
  if (status === 404) {
    return `${message} (pull request artifacts may not be available for this repository yet)`;
  }
  return message;
}
