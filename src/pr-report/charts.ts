// 静的 SVG のグラフ。JS や外部ライブラリを使わず、色は CSS 変数(class 経由)に任せる。
import { escapeHtml, formatAxisDuration, formatDuration, formatShortDateTime } from "./format";
import type { HistoryPoint, ReportLanguage } from "./model";

const NICE_STEPS_SEC = [
  1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600,
];
const MAX_HISTORY_BARS = 20;

interface Scale {
  min: number;
  max: number;
  ticks: number[];
}

export function niceScale(values: ReadonlyArray<number>, { zero = false } = {}): Scale {
  const lo = zero ? 0 : Math.min(...values);
  const hi = Math.max(...values);
  const span = Math.max(hi - lo, 1);
  const step = NICE_STEPS_SEC.find((s) => span / s <= 5) ?? NICE_STEPS_SEC[NICE_STEPS_SEC.length - 1];
  const min = Math.floor(lo / step) * step;
  const max = Math.max(Math.ceil(hi / step) * step, min + step);
  const ticks: number[] = [];
  for (let t = min; t <= max + 1e-9; t += step) ticks.push(t);
  return { min, max, ticks };
}

function project(value: number, scale: Scale, from: number, to: number): number {
  return from + ((value - scale.min) / (scale.max - scale.min)) * (to - from);
}

export interface DistributionArgs {
  baseline: ReadonlyArray<number>;
  median: number;
  current: number;
  labels: { thisPr: string; median: string };
}

export function distributionChart({ baseline, median, current, labels }: DistributionArgs): string {
  const width = 640;
  const left = 24;
  const right = width - 24;
  const scale = niceScale([...baseline, current]);
  const x = (v: number) => project(v, scale, left, right).toFixed(1);
  const dots = baseline
    .map((v, i) => `<circle class="c-dot" cx="${x(v)}" cy="${62 + ((i % 3) - 1) * 9}" r="5"/>`)
    .join("");
  const ticks = scale.ticks
    .map(
      (t) =>
        `<line class="c-grid" x1="${x(t)}" x2="${x(t)}" y1="30" y2="96"/>` +
        `<text class="c-axis" x="${x(t)}" y="114" text-anchor="middle">${escapeHtml(formatAxisDuration(t))}</text>`,
    )
    .join("");
  const cx = Number(x(current));
  const anchor = cx < 90 ? "start" : cx > width - 90 ? "end" : "middle";
  const mx = Number(x(median));
  const manchor = mx < 90 ? "start" : mx > width - 90 ? "end" : "middle";
  return `<svg class="chart" viewBox="0 0 ${width} 120" role="img" aria-label="${escapeHtml(labels.thisPr)}: ${escapeHtml(formatDuration(current))}">
  ${ticks}
  <line class="c-axisline" x1="${left}" x2="${right}" y1="96" y2="96"/>
  ${dots}
  <line class="c-median" x1="${mx}" x2="${mx}" y1="38" y2="96"/>
  <text class="c-median-label" x="${mx}" y="34" text-anchor="${manchor}">${escapeHtml(labels.median)} ${escapeHtml(formatDuration(median))}</text>
  <line class="c-current" x1="${cx}" x2="${cx}" y1="20" y2="96"/>
  <path class="c-current-mark" d="M${cx} 52 l9 10 l-9 10 l-9 -10 z"/>
  <text class="c-current-label" x="${cx}" y="14" text-anchor="${anchor}">${escapeHtml(labels.thisPr)} ${escapeHtml(formatDuration(current))}</text>
</svg>`;
}

export interface HistoryChartArgs {
  points: ReadonlyArray<HistoryPoint>;
  baselineMedian: number | null;
  language: ReportLanguage;
}

export function historyChart({ points, baselineMedian, language }: HistoryChartArgs): string {
  const shown = points.slice(-MAX_HISTORY_BARS);
  const values = shown.map((p) => p.totalSec ?? 0);
  const scale = niceScale([...values, baselineMedian ?? 0], { zero: true });
  const width = 640;
  const top = 24;
  const bottom = 150;
  const left = 52;
  const right = width - 12;
  const slot = (right - left) / shown.length;
  const barWidth = Math.min(48, slot * 0.62);
  const y = (v: number) => project(v, scale, bottom, top);
  const labelEvery = Math.ceil(shown.length / 8);

  const grid = scale.ticks
    .map(
      (t) =>
        `<line class="c-grid" x1="${left}" x2="${right}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/>` +
        `<text class="c-axis" x="${left - 8}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${escapeHtml(formatAxisDuration(t))}</text>`,
    )
    .join("");
  const bars = shown
    .map((p, i) => {
      const cx = left + slot * i + slot / 2;
      const value = p.totalSec;
      const h = value === null ? 0 : bottom - y(value);
      const cls = p.isCurrent ? "c-bar c-bar-current" : "c-bar";
      const showLabel = p.isCurrent || shown.length <= 8;
      const valueLabel =
        value !== null && showLabel
          ? `<text class="c-bar-label${p.isCurrent ? " is-current" : ""}" x="${cx.toFixed(1)}" y="${(bottom - h - 6).toFixed(1)}" text-anchor="middle">${escapeHtml(formatDuration(value))}</text>`
          : "";
      const dateLabel =
        i % labelEvery === 0 || p.isCurrent
          ? `<text class="c-axis" x="${cx.toFixed(1)}" y="${bottom + 18}" text-anchor="middle">${escapeHtml(formatShortDateTime(p.date, language))}</text>`
          : "";
      return `<g><title>${escapeHtml(formatShortDateTime(p.date, language))} · ${escapeHtml(formatDuration(value))}</title><rect class="${cls}" x="${(cx - barWidth / 2).toFixed(1)}" y="${(bottom - h).toFixed(1)}" width="${barWidth.toFixed(1)}" height="${Math.max(h, 0).toFixed(1)}" rx="4"/>${valueLabel}${dateLabel}</g>`;
    })
    .join("");
  const medianLine =
    baselineMedian === null
      ? ""
      : `<line class="c-median" x1="${left}" x2="${right}" y1="${y(baselineMedian).toFixed(1)}" y2="${y(baselineMedian).toFixed(1)}"/>`;
  return `<svg class="chart" viewBox="0 0 ${width} 176" role="img">${grid}${bars}${medianLine}</svg>`;
}

// 「所要時間」と「総実行時間」の違いを示す図。並列 job 2 本を例にする。
export function durationDiagram(labels: { wallClock: string; runnerTime: string }): string {
  return `<svg class="diagram" viewBox="0 0 240 112" aria-hidden="true">
  <rect class="d-job-a" x="8" y="8" width="120" height="14" rx="3"/>
  <rect class="d-job-b" x="48" y="28" width="140" height="14" rx="3"/>
  <path class="d-bracket" d="M8 52 v6 h180 v-6"/>
  <text class="d-label" x="98" y="72" text-anchor="middle">${escapeHtml(labels.wallClock)}</text>
  <rect class="d-job-a" x="8" y="82" width="104" height="14" rx="3"/>
  <rect class="d-job-b" x="112" y="82" width="120" height="14" rx="3"/>
  <text class="d-label" x="120" y="110" text-anchor="middle">${escapeHtml(labels.runnerTime)}</text>
</svg>`;
}
