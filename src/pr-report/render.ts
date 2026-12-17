// ReportModel を自己完結 HTML 1 枚にする。<script> も外部リソースも使わない。
import { distributionChart, durationDiagram, historyChart } from "./charts";
import {
  escapeHtml,
  formatDateTime,
  formatDelta,
  formatDuration,
  formatPercent,
} from "./format";
import { messagesFor, type Messages } from "./i18n";
import type { Comparison, JobRow, ReportModel, StepRow, Verdict } from "./model";
import { STYLES } from "./styles";

export const REPORT_SCHEMA_VERSION = 1;

const ICONS = {
  clock: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="8" r="6.2"/><path d="M8 4.5V8l2.4 1.6" stroke-linecap="round"/></svg>`,
  faster: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v10M3.5 8.5 8 13l4.5-4.5"/></svg>`,
  slower: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/></svg>`,
  same: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3.5 6.5h9M3.5 9.5h9"/></svg>`,
  chevron: `<svg class="chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 3.5 4.5 4.5L6 12.5"/></svg>`,
};

export function renderReportHtml(model: ReportModel): string {
  const t = messagesFor(model.meta.language);
  return `<!doctype html>
<html lang="${t.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="ghtrack">
<meta name="ghtrack-report-schema" content="${REPORT_SCHEMA_VERSION}">
<title>${escapeHtml(`${t.title} · ${model.meta.trackName}`)}</title>
<style>${STYLES}</style>
</head>
<body>
<main class="page">
${renderHero(model, t)}
${renderKpis(model, t)}
${renderDistribution(model, t)}
${renderJobs(model, t)}
${renderHistory(model, t)}
${renderFooter(model, t)}
</main>
</body>
</html>
`;
}

function verdictIcon(verdict: Verdict): string {
  if (verdict === "faster") return ICONS.faster;
  if (verdict === "slower") return ICONS.slower;
  if (verdict === "same") return ICONS.same;
  return "";
}

function pill(c: Comparison, t: Messages, text: string, large = false): string {
  return `<span class="pill${large ? " lg" : ""} v-${c.verdict}">${verdictIcon(c.verdict)}${escapeHtml(text)}</span>`;
}

function headline(c: Comparison, t: Messages, branch: string): string {
  const pct = formatPercent(c.delta?.percent ?? null).replace(/^[+−±]/, "");
  const fallback = formatDuration(Math.abs(c.delta?.absolute ?? 0));
  return t.verdictHeadline[c.verdict](pct === "" ? fallback : pct, branch);
}

function renderHero(model: ReportModel, t: Messages): string {
  const { meta } = model;
  const base = `${meta.serverUrl}/${meta.owner}/${meta.repo}`;
  const runUrl = `${base}/actions/runs/${meta.runId}/attempts/${meta.runAttempt}`;
  const meta1 = [
    `<a class="meta-item" href="${escapeHtml(`${base}/pull/${meta.prNumber}`)}">#${meta.prNumber}</a>`,
    `<a class="meta-item mono" href="${escapeHtml(`${base}/commit/${meta.headSha}`)}">${escapeHtml(meta.headSha.slice(0, 7))}</a>`,
    `<a class="meta-item" href="${escapeHtml(runUrl)}">${t.run} ${meta.runId}${meta.runAttempt > 1 ? ` · ${escapeHtml(t.attempt(meta.runAttempt))}` : ""}</a>`,
  ].join("");
  return `<header class="card hero v-${model.total.verdict}">
  <div class="hero-top">
    <span class="brand">${ICONS.clock}ghtrack</span>
    <nav class="meta">${meta1}</nav>
  </div>
  <div class="hero-main">
    <div class="hero-title">
      <div class="eyebrow">${escapeHtml(t.title)}</div>
      <h1>${escapeHtml(headline(model.total, t, meta.baselineBranch))}</h1>
      <div class="track">${escapeHtml(meta.workflow)} · ${escapeHtml(meta.trackName)}</div>
    </div>
    ${model.total.delta ? pill(model.total, t, formatDelta(model.total.delta), true) : ""}
  </div>
</header>`;
}

function renderKpis(model: ReportModel, t: Messages): string {
  const diagram = durationDiagram({ wallClock: t.diagramWallClock, runnerTime: t.diagramRunnerTime });
  return `<section class="kpis">
  ${kpiCard(model.total, t.durationLabel, t.durationHelp, diagram, model, t)}
  ${kpiCard(model.runnerTime, t.runnerTimeLabel, t.runnerTimeHelp, diagram, model, t)}
</section>`;
}

function kpiCard(
  c: Comparison,
  label: string,
  help: string,
  diagram: string,
  model: ReportModel,
  t: Messages,
): string {
  const branch = model.meta.baselineBranch;
  const sub =
    c.baselineMedian === null
      ? escapeHtml(t.noBaseline(branch))
      : `<strong>${escapeHtml(formatDuration(c.baselineMedian))}</strong> · ${escapeHtml(t.baselineLine(branch, c.baselineCount))}`;
  return `<div class="card kpi">
    <div class="kpi-label">${escapeHtml(label)}
      <span class="help" tabindex="0"><span class="help-icon">?</span><span class="help-tip" role="tooltip">${escapeHtml(help)}${diagram}</span></span>
    </div>
    <div class="kpi-value">
      <span class="kpi-number">${escapeHtml(formatDuration(c.current))}</span>
      ${c.delta ? pill(c, t, formatDelta(c.delta)) : pill(c, t, t.verdictShort[c.verdict])}
    </div>
    <div class="kpi-sub">${sub}</div>
  </div>`;
}

function renderDistribution(model: ReportModel, t: Messages): string {
  const branch = model.meta.baselineBranch;
  const { current, baselineMedian } = model.total;
  if (current === null || baselineMedian === null || model.baselineTotals.length === 0) {
    return `<section class="card"><div class="section-head"><h2>${escapeHtml(t.distributionTitle)}</h2></div>
  <div class="section-body muted">${escapeHtml(t.distributionEmpty(branch))}</div></section>`;
  }
  const count = model.baselineTotals.length;
  const slowerThan = model.baselineTotals.filter((v) => v < current).length;
  const fasterThan = model.baselineTotals.filter((v) => v > current).length;
  const rank =
    fasterThan > slowerThan
      ? t.distributionFaster(fasterThan, count, branch)
      : t.distributionSlower(slowerThan, count, branch);
  const chart = distributionChart({
    baseline: model.baselineTotals,
    median: baselineMedian,
    current,
    labels: { thisPr: t.thisPr, median: t.median },
  });
  return `<section class="card">
  <div class="section-head"><h2>${escapeHtml(t.distributionTitle)}</h2>
    <span class="rank muted">${escapeHtml(rank)}</span></div>
  <div class="section-body">${chart}</div>
</section>`;
}

function renderJobs(model: ReportModel, t: Messages): string {
  if (model.jobs.length === 0) return "";
  const branch = model.meta.baselineBranch;
  const scaleMax = maxOf(model.jobs);
  const head = `<div class="row row-head"><span>${escapeHtml(t.colJob)}</span><span class="num">${escapeHtml(t.colThisPr)}</span><span class="num hide-sm">${escapeHtml(t.colBaseline(branch))}</span><span class="num">${escapeHtml(t.colChange)}</span><span class="hide-sm"></span></div>`;
  return `<section class="card">
  <div class="section-head"><h2>${escapeHtml(t.jobsTitle)}</h2><span class="muted">${escapeHtml(t.jobsHint)}</span></div>
  <div class="jobs">${head}${model.jobs.map((job) => jobBlock(job, scaleMax, t)).join("")}</div>
  <div class="legend"><span><i class="cur"></i>${escapeHtml(t.colThisPr)}</span><span><i></i>${escapeHtml(t.colBaseline(branch))}</span></div>
</section>`;
}

function jobBlock(job: JobRow, scaleMax: number, t: Messages): string {
  const status = job.verdict === "pending" ? "pending" : (job.conclusion ?? "none");
  const name = `<span class="job-name">${ICONS.chevron}<span class="status-dot s-${escapeHtml(status)}"></span><span class="name" title="${escapeHtml(job.name)}">${escapeHtml(job.name)}</span></span>`;
  const stepMax = maxOf(job.steps);
  const steps =
    job.steps.length === 0
      ? `<div class="empty muted">${escapeHtml(t.noSteps)}</div>`
      : job.steps.map((s) => stepRow(s, stepMax, t)).join("");
  return `<details class="job"><summary class="row v-${job.verdict}">${name}${cells(job, scaleMax, t)}</summary><div class="steps">${steps}</div></details>`;
}

function stepRow(step: StepRow, scaleMax: number, t: Messages): string {
  return `<div class="row v-${step.verdict}"><span class="job-name"><span class="name" title="${escapeHtml(step.name)}">${escapeHtml(step.name)}</span></span>${cells(step, scaleMax, t)}</div>`;
}

function cells(c: Comparison, scaleMax: number, t: Messages): string {
  const change = c.delta ? pill(c, t, formatDelta(c.delta)) : pill(c, t, t.verdictShort[c.verdict]);
  return `<span class="num">${escapeHtml(formatDuration(c.current))}</span><span class="num muted hide-sm">${escapeHtml(formatDuration(c.baselineMedian))}</span><span class="change">${change}</span>${bars(c, scaleMax)}`;
}

function bars(c: Comparison, scaleMax: number): string {
  const width = (v: number | null) => (v === null || scaleMax <= 0 ? 0 : Math.min(100, (v / scaleMax) * 100));
  return `<span class="bars hide-sm" aria-hidden="true"><span class="bar cur" style="width:${width(c.current).toFixed(1)}%"></span><span class="bar" style="width:${width(c.baselineMedian).toFixed(1)}%"></span></span>`;
}

function maxOf(rows: ReadonlyArray<Comparison>): number {
  return Math.max(0, ...rows.flatMap((r) => [r.current ?? 0, r.baselineMedian ?? 0]));
}

function renderHistory(model: ReportModel, t: Messages): string {
  const body =
    model.history.length < 2
      ? `<div class="section-body muted">${escapeHtml(t.historyFirst)}</div>`
      : `<div class="section-body">${historyChart({ points: model.history, baselineMedian: model.total.baselineMedian, language: model.meta.language })}</div>
  ${model.total.baselineMedian === null ? "" : `<div class="legend"><span><i class="cur"></i>${escapeHtml(t.thisPr)}</span><span><i class="dash"></i>${escapeHtml(t.historyLegend(model.meta.baselineBranch))}</span></div>`}`;
  return `<section class="card"><div class="section-head"><h2>${escapeHtml(t.historyTitle)}</h2></div>${body}</section>`;
}

function renderFooter(model: ReportModel, t: Messages): string {
  const { meta } = model;
  const dashboard = meta.dashboardUrl
    ? `<div><a href="${escapeHtml(meta.dashboardUrl)}">${escapeHtml(t.footerDashboard)} →</a></div>`
    : "";
  return `<footer class="footer">
  ${dashboard}
  <div>${escapeHtml(t.footerBaseline(meta.baselineBranch, meta.baselineLimit))} ${escapeHtml(t.footerSame)}</div>
  <div>${escapeHtml(t.footerGenerated(formatDateTime(meta.generatedAt, meta.language)))}</div>
</footer>`;
}
