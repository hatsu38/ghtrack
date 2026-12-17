// 表示用の整形。HTML に埋め込む文字列は必ず escapeHtml を通す。
import type { Delta, ReportLanguage } from "./model";

const MINUS = "−";

export function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatDuration(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return "—";
  const abs = Math.abs(sec);
  if (abs < 10) return `${abs.toFixed(1)}s`;
  const rounded = Math.round(abs);
  if (rounded < 60) return `${rounded}s`;
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  if (h > 0) return `${h}h ${pad2(m)}m`;
  return `${m}m ${pad2(s)}s`;
}

// 目盛り用。切りの良い値なので端数の 0 を省く(8m 00s → 8m)。
export function formatAxisDuration(sec: number): string {
  if (sec === 0) return "0";
  if (sec >= 3600 && sec % 3600 === 0) return `${sec / 3600}h`;
  if (sec >= 60 && sec % 60 === 0) return `${sec / 60}m`;
  return formatDuration(sec);
}

export function formatSignedDuration(sec: number): string {
  if (Math.abs(sec) < 0.05) return "±0s";
  const sign = sec > 0 ? "+" : sec < 0 ? MINUS : "±";
  return `${sign}${formatDuration(Math.abs(sec))}`;
}

export function formatPercent(percent: number | null): string {
  if (percent === null || !Number.isFinite(percent)) return "";
  const rounded = Math.round(percent);
  if (rounded === 0) return "±0%";
  return `${rounded > 0 ? "+" : MINUS}${Math.abs(rounded)}%`;
}

export function formatDelta(delta: Delta | null): string {
  if (delta === null) return "—";
  const percent = formatPercent(delta.percent);
  return percent === ""
    ? formatSignedDuration(delta.absolute)
    : `${formatSignedDuration(delta.absolute)} (${percent})`;
}

// JS を使わない静的 HTML なので閲覧者のタイムゾーンには合わせられない。
// 言語ごとに固定のタイムゾーンで出し、ラベルで明示する。
const TIME_ZONES: Record<ReportLanguage, { zone: string; label: string; locale: string }> = {
  en: { zone: "UTC", label: "UTC", locale: "en-US" },
  ja: { zone: "Asia/Tokyo", label: "JST", locale: "ja-JP" },
};

export function formatDateTime(millis: number, language: ReportLanguage): string {
  const tz = TIME_ZONES[language];
  const text = new Intl.DateTimeFormat(tz.locale, {
    timeZone: tz.zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(millis));
  return `${text} ${tz.label}`;
}

export function formatShortDateTime(millis: number, language: ReportLanguage): string {
  const tz = TIME_ZONES[language];
  return new Intl.DateTimeFormat(tz.locale, {
    timeZone: tz.zone,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(millis));
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}
