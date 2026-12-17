// PR artifact レポートの描画用モデル。計算(stats)と描画(render)を分けるための境界。
// このファイルは型だけを持つ(テストから .ts を直接 import できるよう実行時コードを置かない)。

export type Verdict =
  | "faster"
  | "slower"
  | "same"
  | "new" // 基準ブランチに記録がない
  | "missing" // 基準ブランチにはあるがこの run では実行されなかった
  | "pending"; // この run で未完了(ghtrack 自身の job など)

export interface Delta {
  absolute: number;
  percent: number | null;
}

export interface Comparison {
  current: number | null;
  baselineMedian: number | null;
  baselineCount: number;
  delta: Delta | null;
  verdict: Verdict;
}

export interface StepRow extends Comparison {
  name: string;
}

export interface JobRow extends Comparison {
  name: string;
  conclusion: string | null;
  steps: StepRow[];
}

export interface HistoryPoint {
  runId: number;
  runAttempt: number;
  date: number;
  totalSec: number | null;
  isCurrent: boolean;
}

export interface ReportMeta {
  serverUrl: string;
  owner: string;
  repo: string;
  prNumber: number;
  headSha: string;
  trackName: string;
  workflow: string;
  runId: number;
  runAttempt: number;
  baselineBranch: string;
  // 基準として読み込む run 数の上限(表示用)。
  baselineLimit: number;
  dashboardUrl: string | null;
  generatedAt: number;
  language: ReportLanguage;
}

export type ReportLanguage = "en" | "ja";

export interface ReportModel {
  meta: ReportMeta;
  total: Comparison;
  runnerTime: Comparison;
  // 基準ブランチの直近 run の所要時間(古い順)。分布図に使う。
  baselineTotals: number[];
  jobs: JobRow[];
  history: HistoryPoint[];
}
