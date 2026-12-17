import assert from 'node:assert/strict';
import test from 'node:test';
import { niceScale } from '../src/pr-report/charts.ts';
import { formatDelta, formatDuration } from '../src/pr-report/format.ts';
import { renderReportHtml } from '../src/pr-report/render.ts';
import { buildReportModel } from '../src/pr-report/stats.ts';

const job = (name, duration, conclusion = 'success') => ({ name, duration_sec: duration, status: 'completed', conclusion, steps: [{ name: 'run', number: 1, duration_sec: duration, status: 'completed', conclusion }] });
const entry = (runId, total, jobs) => ({ schema_version: 1, commit: 'c', branch: 'main', event: 'push', date: Date.UTC(2026, 11, runId), workflow: 'test', workflow_file: 'test', run_id: runId, run_attempt: 1, total_duration_sec: total, jobs });
const meta = (extra = {}) => ({ serverUrl: 'https://github.com', owner: 'o', repo: 'r', prNumber: 7, headSha: '0123456789abcdef', trackName: 'test', workflow: 'test', runId: 20, runAttempt: 1, baselineBranch: 'main', baselineLimit: 20, dashboardUrl: 'https://o.github.io/r/', generatedAt: Date.UTC(2026, 11, 18), language: 'en', ...extra });

const render = (extra, jobName = 'build') => {
  const current = entry(20, 130, [job(jobName, 130)]);
  const baseline = [entry(1, 100, [job(jobName, 100)]), entry(2, 110, [job(jobName, 110)])];
  return renderReportHtml(buildReportModel({ current, baseline, prRuns: [entry(19, 120, [job(jobName, 120)]), current], meta: meta(extra) }));
};

test('自己完結 HTML: script も外部リソースも含まない', () => {
  const html = render();
  assert.match(html, /^<!doctype html>/);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /<link/i);
  assert.doesNotMatch(html, /src="http/);
  assert.match(html, /<meta name="ghtrack-report-schema" content="1">/);
});

test('判定と主要な数字を出す', () => {
  const html = render();
  assert.match(html, /24% slower than main/);
  assert.match(html, /2m 10s/);
  assert.match(html, /href="https:\/\/github.com\/o\/r\/pull\/7"/);
  assert.match(html, /0123456/);
  assert.match(html, /https:\/\/o.github.io\/r\//);
});

test('job 名などの外部入力をエスケープする', () => {
  const html = render({}, '<img src=x onerror=alert(1)>');
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('日本語の文言に切り替えられる', () => {
  const html = render({ language: 'ja' });
  assert.match(html, /<html lang="ja">/);
  assert.match(html, /main より 24% 遅い/);
  assert.match(html, /JST/);
});

test('基準がなくても描画できる', () => {
  const current = entry(20, 130, [job('build', 130)]);
  const html = renderReportHtml(buildReportModel({ current, baseline: [], prRuns: [], meta: meta() }));
  assert.match(html, /No main runs to compare yet/);
  assert.match(html, /first recorded run/);
});

test('時間の表記', () => {
  assert.equal(formatDuration(4.25), '4.3s');
  assert.equal(formatDuration(42.4), '42s');
  assert.equal(formatDuration(125), '2m 05s');
  assert.equal(formatDuration(3725), '1h 02m');
  assert.equal(formatDuration(null), '—');
  assert.equal(formatDelta({ absolute: -12, percent: -10 }), '−12s (−10%)');
  assert.equal(formatDelta({ absolute: 5, percent: null }), '+5.0s');
});

test('目盛りは切りの良い秒数で範囲を覆う', () => {
  const s = niceScale([95, 130]);
  assert.ok(s.min <= 95 && s.max >= 130);
  assert.ok(s.ticks.length >= 2 && s.ticks.length <= 6);
  assert.deepEqual(niceScale([0, 0], { zero: true }).ticks.length >= 2, true);
});
