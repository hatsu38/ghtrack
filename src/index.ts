import * as core from "@actions/core";
import * as github from "@actions/github";
import { collectEntry } from "./collect";
import { publishPrReport } from "./pr-report";
import { writeEntryToGhPages } from "./storage";
import type { Inputs } from "./types";
import { defaultTrackName, validateTrackName } from "./workflow-file";

async function run(): Promise<void> {
  try {
    if (isForkPullRequest(github.context)) {
      core.notice(
        "Skipping ghtrack: running on a pull_request from a fork (no write access to base repo).",
      );
      return;
    }

    const inputs = resolveInputs();
    core.setSecret(inputs.token);

    const octokit = github.getOctokit(inputs.token);
    const { owner, repo } = github.context.repo;

    const entry = await collectEntry({
      octokit,
      owner,
      repo,
      context: github.context,
    });

    await writeEntryToGhPages({ octokit, owner, repo, inputs, entry });

    if (inputs.prArtifact) {
      await publishPrReport({ octokit, owner, repo, inputs, entry, context: github.context });
    }
  } catch (err) {
    core.setFailed(err instanceof Error ? err.message : String(err));
  }
}

function resolveInputs(): Inputs {
  const raw = core.getInput("track-name").trim();
  let trackName: string;
  if (raw === "") {
    trackName = defaultTrackName();
  } else {
    validateTrackName(raw);
    trackName = raw;
  }

  return {
    token: core.getInput("github-token", { required: true }),
    ghPagesBranch: core.getInput("gh-pages-branch") || "gh-pages",
    trackName,
    prArtifact: core.getBooleanInput("pr-artifact"),
    baselineBranch: optionalInput("pr-artifact-baseline-branch"),
    reportLanguage: resolveReportLanguage(),
    dashboardUrl: resolveDashboardUrl(),
  };
}

function optionalInput(name: string): string | null {
  const value = core.getInput(name).trim();
  return value === "" ? null : value;
}

function resolveReportLanguage(): "en" | "ja" {
  const value = optionalInput("pr-artifact-language") ?? "en";
  if (value !== "en" && value !== "ja") {
    // レポート用の設定ミスで run の記録まで止めないよう、既定値に戻して続行する。
    core.warning(`Invalid pr-artifact-language: "${value}". Falling back to "en".`);
    return "en";
  }
  return value;
}

function resolveDashboardUrl(): string | null {
  const value = optionalInput("dashboard-url");
  if (value === null) return null;
  const url = URL.canParse(value) ? new URL(value) : null;
  if (url === null || (url.protocol !== "https:" && url.protocol !== "http:")) {
    core.warning(`Invalid dashboard-url: "${value}". It must be an http(s) URL; the link is omitted.`);
    return null;
  }
  return url.toString();
}

function isForkPullRequest(context: typeof github.context): boolean {
  if (
    context.eventName !== "pull_request" &&
    context.eventName !== "pull_request_target"
  ) {
    return false;
  }
  const payload = context.payload as {
    pull_request?: { head?: { repo?: { full_name?: string | null } | null } };
  };
  const headFullName = payload.pull_request?.head?.repo?.full_name ?? null;
  const baseFullName = `${context.repo.owner}/${context.repo.repo}`;
  return headFullName !== null && headFullName !== baseFullName;
}

run();
