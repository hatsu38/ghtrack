import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReportModel, compare, isHealthyRun, median } from '../src/pr-report/stats.ts';

const step = (name, duration) => ({ name, number: 1, duration_sec: duration, status: 'completed', conclusion: 'success' });
const job = (name, duration, conclusion = 'success', steps = []) => ({ name, duration_sec: duration, status: 'completed', conclusion, steps });
const entry = (runId, total, jobs, extra = {}) => ({
  schema_version: 1, commit: 'abc', branch: 'main', event: 'push', date: runId * 1000,
  workflow: 'test', workflow_file: 'test', run_id: runId, run_attempt: 1,
  total_duration_sec: total, jobs, ...extra,
});
const meta = { serverUrl: 'https://github.com', baselineLimit: 20, owner: 'o', repo: 'r', prNumber: 1, headSha: 'h', trackName: 'test', workflow: 'test', runId: 99, runAttempt: 1, baselineBranch: 'main', dashboardUrl: null, generatedAt: 0, language: 'en' };

test('median は偶数個で中央 2 値の平均、欠測を除外し、空なら null', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([null, 5, NaN]), 5);
  assert.equal(median([]), null);
});

test('compare は僅差を same、それ以外を faster / slower と判定する', () => {
  assert.equal(compare(100, [100, 100]).verdict, 'same');
  assert.equal(compare(102, [100]).verdict, 'same'); // 3 秒未満
  assert.equal(compare(104, [100]).verdict, 'same'); // 5% 未満
  assert.equal(compare(120, [100]).verdict, 'slower');
  assert.equal(compare(80, [100]).verdict, 'faster');
  assert.deepEqual({ ...compare(80, [100]).delta }, { absolute: -20, percent: -20 });
});

test('compare は欠測を new / missing / pending として区別し、比率を捏造しない', () => {
  assert.equal(compare(10, []).verdict, 'new');
  assert.equal(compare(null, [10], { present: false }).verdict, 'missing');
  assert.equal(compare(null, [10]).verdict, 'pending');
  assert.equal(compare(10, [0, 0]).delta.percent, null);
});

test('isHealthyRun は失敗・キャンセルを含む run を基準から外す', () => {
  assert.equal(isHealthyRun(entry(1, 10, [job('a', 1), job('track', null, null)])), true);
  assert.equal(isHealthyRun(entry(1, 10, [job('a', 1, 'skipped')])), true);
  assert.equal(isHealthyRun(entry(1, 10, [job('a', 1, 'failure')])), false);
  assert.equal(isHealthyRun(entry(1, 10, [job('a', 1, 'cancelled')])), false);
  assert.equal(isHealthyRun(entry(1, null, [job('a', 1)])), false);
});

test('buildReportModel は job / step を基準の中央値と比べ、消えた job も残す', () => {
  const current = entry(99, 130, [
    job('build', 60, 'success', [step('install', 30), step('compile', 30)]),
    job('lint', 20),
    job('track', null, null),
  ], { branch: 'feat', event: 'pull_request' });
  const baseline = [
    entry(1, 100, [job('build', 40, 'success', [step('install', 20), step('compile', 20)]), job('e2e', 50)]),
    entry(2, 100, [job('build', 40, 'success', [step('install', 20), step('compile', 20)]), job('e2e', 50)]),
    entry(3, 999, [job('build', 400, 'failure')]),
  ];
  const model = buildReportModel({ current, baseline, prRuns: [current], meta });

  assert.equal(model.total.baselineMedian, 100);
  assert.equal(model.total.verdict, 'slower');
  assert.deepEqual(model.baselineTotals, [100, 100]); // 失敗 run を除外
  assert.equal(model.runnerTime.current, 80);
  assert.equal(model.runnerTime.baselineMedian, 90);

  const names = model.jobs.map((j) => j.name);
  assert.deepEqual(names, ['build', 'lint', 'e2e']); // 未完了の track は出さない
  const build = model.jobs[0];
  assert.equal(build.verdict, 'slower');
  assert.deepEqual(build.steps.map((s) => [s.name, s.baselineMedian, s.verdict]), [['install', 20, 'slower'], ['compile', 20, 'slower']]);
  assert.equal(model.jobs[1].verdict, 'new');
  assert.equal(model.jobs[2].verdict, 'missing');
});

test('buildReportModel は PR の run 履歴を古い順に並べ、現在の run に印を付ける', () => {
  const current = entry(30, 90, [job('a', 90)]);
  const older = entry(10, 120, [job('a', 120)]);
  const middle = entry(20, 100, [job('a', 100)]);
  const model = buildReportModel({ current, baseline: [], prRuns: [current, older, middle], meta });
  assert.deepEqual(model.history.map((h) => [h.runId, h.isCurrent]), [[10, false], [20, false], [30, true]]);
  assert.equal(model.total.verdict, 'new');
});

test('buildReportModel は現在の run が prRuns に無くても履歴に含める', () => {
  const current = entry(30, 90, [job('a', 90)]);
  const model = buildReportModel({ current, baseline: [], prRuns: [], meta });
  assert.deepEqual(model.history.map((h) => h.runId), [30]);
});
