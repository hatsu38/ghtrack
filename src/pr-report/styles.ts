// PR の Artifacts タブに馴染むよう、GitHub の配色に寄せた自己完結 CSS。
// 外部フォント・画像・スクリプトに依存しないので、配信元が変わっても崩れない。
export const STYLES = `
:root {
  color-scheme: light dark;
  --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", "Hiragino Sans", "Noto Sans JP", Helvetica, Arial, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
  --bg: #f6f8fa;
  --card: #ffffff;
  --subtle: #f6f8fa;
  --border: #d1d9e0;
  --divider: #d1d9e0b3;
  --fg: #1f2328;
  --muted: #59636e;
  --accent: #0969da;
  --accent-bg: #ddf4ff;
  --good: #1a7f37;
  --good-bg: #dafbe1;
  --bad: #cf222e;
  --bad-bg: #ffebe9;
  --warn: #9a6700;
  --warn-bg: #fff8c5;
  --neutral: #59636e;
  --neutral-bg: #818b981f;
  --bar-base: #c8d1da;
  --dot: #8c959f;
  --shadow: 0 1px 2px rgba(31, 35, 40, 0.06);
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #010409;
    --card: #0d1117;
    --subtle: #151b23;
    --border: #3d444d;
    --divider: #3d444db3;
    --fg: #f0f6fc;
    --muted: #9198a1;
    --accent: #4493f8;
    --accent-bg: #388bfd26;
    --good: #3fb950;
    --good-bg: #2ea04326;
    --bad: #f85149;
    --bad-bg: #f8514926;
    --warn: #d29922;
    --warn-bg: #bb800926;
    --neutral: #9198a1;
    --neutral-bg: #656c7633;
    --bar-base: #3d444d;
    --dot: #656c76;
    --shadow: none;
  }
}
* { box-sizing: border-box; }
html { background: var(--bg); }
body {
  margin: 0;
  padding: 24px 16px 40px;
  color: var(--fg);
  font: 14px/1.5 var(--font-sans);
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: antialiased;
}
.page { max-width: 960px; margin: 0 auto; display: grid; gap: 16px; }
.card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: var(--shadow);
}
.card-body { padding: 20px 24px; }
h1, h2 { margin: 0; line-height: 1.25; }
h2 { font-size: 15px; font-weight: 600; }
.mono { font-family: var(--font-mono); font-size: 12.5px; }
.muted { color: var(--muted); }
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }

/* header */
.hero { overflow: hidden; }
.hero-top { display: flex; align-items: center; gap: 10px; padding: 16px 24px; border-bottom: 1px solid var(--divider); }
.brand { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; font-size: 13px; color: var(--muted); }
.brand svg { width: 16px; height: 16px; }
.meta { margin-left: auto; display: flex; flex-wrap: wrap; gap: 6px 14px; justify-content: flex-end; color: var(--muted); font-size: 12.5px; }
.meta-item { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.hero-main { display: flex; align-items: center; gap: 20px; padding: 22px 24px 24px; flex-wrap: wrap; }
.hero-title { flex: 1 1 320px; }
.hero-title .eyebrow { font-size: 12.5px; color: var(--muted); margin-bottom: 4px; }
.hero-title h1 { font-size: 24px; font-weight: 650; letter-spacing: -0.01em; }
.hero-title .track { font-family: var(--font-mono); font-size: 13px; color: var(--muted); margin-top: 6px; }
.hero.v-faster { border-top: 4px solid var(--good); }
.hero.v-slower { border-top: 4px solid var(--bad); }
.hero.v-same, .hero.v-new, .hero.v-missing { border-top: 4px solid var(--neutral); }
.hero.v-pending { border-top: 4px solid var(--warn); }

/* verdict pill */
.pill {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 10px; border-radius: 999px;
  font-size: 12px; font-weight: 600; white-space: nowrap;
}
.pill.lg { font-size: 14px; padding: 6px 14px; }
.pill svg { width: 14px; height: 14px; }
.v-faster .pill, .pill.v-faster { color: var(--good); background: var(--good-bg); }
.v-slower .pill, .pill.v-slower { color: var(--bad); background: var(--bad-bg); }
.pill.v-same, .pill.v-missing { color: var(--neutral); background: var(--neutral-bg); }
.pill.v-new { color: var(--accent); background: var(--accent-bg); }
.pill.v-pending { color: var(--warn); background: var(--warn-bg); }

/* KPI */
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
.kpi { padding: 18px 22px 20px; position: relative; }
.kpi-label { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--muted); }
.kpi-value { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-top: 6px; }
.kpi-number { font-size: 34px; font-weight: 650; letter-spacing: -0.02em; line-height: 1.1; }
.kpi-sub { margin-top: 8px; font-size: 12.5px; color: var(--muted); }
.kpi-sub strong { color: var(--fg); font-weight: 600; }

/* help tooltip (CSS only) */
.help { position: relative; display: inline-flex; }
.help-icon {
  width: 16px; height: 16px; border-radius: 50%;
  border: 1px solid var(--border); color: var(--muted);
  font-size: 11px; font-weight: 700; line-height: 14px; text-align: center;
  cursor: help; background: var(--card);
}
.help-tip {
  visibility: hidden; opacity: 0;
  position: absolute; z-index: 10; top: 24px; left: -8px; width: 280px;
  padding: 12px 14px; border-radius: 10px;
  background: var(--card); border: 1px solid var(--border);
  box-shadow: 0 8px 24px rgba(1, 4, 9, 0.18);
  color: var(--fg); font-size: 12.5px; font-weight: 400; line-height: 1.55;
}
.help:hover .help-tip, .help:focus-within .help-tip { visibility: visible; opacity: 1; }
.diagram { display: block; width: 100%; height: auto; margin-top: 10px; }
.d-job-a { fill: var(--accent); opacity: .85; }
.d-job-b { fill: var(--good); opacity: .85; }
.d-bracket { fill: none; stroke: var(--muted); stroke-width: 1.5; }
.d-label { fill: var(--muted); font-size: 11px; }

/* section */
.section-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; padding: 16px 24px 0; }
.section-head .muted { font-size: 12.5px; }
.section-body { padding: 8px 24px 20px; }
.chart { display: block; width: 100%; height: auto; overflow: visible; }
.chart text { font-family: var(--font-sans); }
.c-grid { stroke: var(--divider); stroke-width: 1; }
.c-axisline { stroke: var(--border); stroke-width: 1; }
.c-axis { fill: var(--muted); font-size: 11px; }
.c-dot { fill: var(--dot); opacity: .75; }
.c-median { stroke: var(--muted); stroke-width: 1.5; stroke-dasharray: 4 4; }
.c-median-label { fill: var(--muted); font-size: 11.5px; }
.c-current { stroke: var(--accent); stroke-width: 2; }
.c-current-mark { fill: var(--accent); stroke: var(--card); stroke-width: 2; }
.c-current-label { fill: var(--accent); font-size: 12px; font-weight: 600; }
.c-bar { fill: var(--bar-base); }
.c-bar-current { fill: var(--accent); }
.c-bar-label { fill: var(--muted); font-size: 11px; }
.c-bar-label.is-current { fill: var(--accent); font-weight: 600; }
.rank { margin-top: 4px; font-size: 13px; }
.rank strong { font-weight: 600; }

/* jobs */
.jobs { margin: 8px 0 0; border-top: 1px solid var(--divider); }
.row {
  display: grid;
  grid-template-columns: minmax(0, 2.2fr) 0.9fr 0.9fr 1.3fr minmax(90px, 1.4fr);
  align-items: center; gap: 12px;
  padding: 10px 24px;
}
.row-head { font-size: 12px; font-weight: 600; color: var(--muted); border-bottom: 1px solid var(--divider); padding-top: 8px; padding-bottom: 8px; }
.num { text-align: right; white-space: nowrap; }
.job { border-bottom: 1px solid var(--divider); }
.job:last-child { border-bottom: 0; }
.job > summary { list-style: none; cursor: pointer; }
.job > summary::-webkit-details-marker { display: none; }
.job > summary:hover { background: var(--subtle); }
.job[open] > summary { background: var(--subtle); }
.job-name { display: flex; align-items: center; gap: 8px; min-width: 0; font-weight: 500; }
.job-name span.name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chev { flex: none; display: block; width: 12px; height: 12px; color: var(--muted); }
.job[open] .chev { transform: rotate(90deg); }
.status-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--neutral); }
.status-dot.s-success { background: var(--good); }
.status-dot.s-failure, .status-dot.s-timed_out, .status-dot.s-cancelled { background: var(--bad); }
.status-dot.s-pending { background: var(--warn); }
.change { display: flex; justify-content: flex-end; }
.bars { display: grid; gap: 3px; }
.bar { height: 6px; border-radius: 3px; background: var(--bar-base); min-width: 2px; }
.bar.cur { background: var(--accent); }
.steps { padding: 4px 0 10px; background: var(--subtle); }
.steps .row { padding-top: 5px; padding-bottom: 5px; font-size: 13px; }
.steps .job-name { font-weight: 400; padding-left: 28px; color: var(--muted); }
.steps .empty { padding: 8px 24px 8px 52px; font-size: 12.5px; }
.legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: var(--muted); padding: 10px 24px 14px; border-top: 1px solid var(--divider); }
.legend i { display: inline-block; width: 14px; height: 6px; border-radius: 3px; margin-right: 6px; vertical-align: middle; background: var(--bar-base); }
.legend i.cur { background: var(--accent); }
.legend i.dash { height: 0; border-top: 2px dashed var(--muted); background: none; border-radius: 0; }

/* footer */
.footer { padding: 4px 8px; font-size: 12px; color: var(--muted); display: grid; gap: 4px; }
.footer a { font-weight: 500; }

@media (max-width: 640px) {
  body { padding: 12px 8px 32px; }
  .row { grid-template-columns: minmax(0, 1fr) auto auto; padding-left: 14px; padding-right: 14px; }
  .job-name span.name { white-space: normal; overflow-wrap: anywhere; }
  .steps .job-name { padding-left: 20px; }
  .card-body, .section-head, .section-body, .hero-top, .hero-main, .legend { padding-left: 16px; padding-right: 16px; }
  .chart text { font-size: 15px; }
  .row > .hide-sm { display: none; }
  .hero-top { flex-wrap: wrap; }
  .meta { margin-left: 0; justify-content: flex-start; }
  .kpi-number { font-size: 28px; }
}
`;
