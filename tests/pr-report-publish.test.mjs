import assert from 'node:assert/strict';
import test from 'node:test';
import { loadHistory } from '../src/pr-report/history.ts';
import { publishPrReport } from '../src/pr-report/index.ts';

const job = (d, conclusion = 'success') => ({ name: 'build', duration_sec: d, status: 'completed', conclusion, steps: [] });
const entry = (runId, branch, event, conclusion = 'success') => ({ schema_version: 1, commit: 'c', branch, event, date: runId, workflow: 'CI', workflow_file: 'ci', run_id: runId, run_attempt: 1, total_duration_sec: 100 + runId, jobs: [job(100 + runId, conclusion)] });

function fakeOctokit(files, { putStatus = 200 } = {}) {
  const puts = [];
  const encode = (v) => ({ data: { type: 'file', content: Buffer.from(JSON.stringify(v)).toString('base64') } });
  return {
    puts,
    rest: {
      repos: {
        async getContent({ path, ref }) {
          assert.equal(ref, 'gh-pages');
          if (!(path in files)) throw Object.assign(new Error('Not Found'), { status: 404 });
          return encode(files[path]);
        },
        async getPages() { return { data: { html_url: 'https://o.github.io/r/' } }; },
      },
    },
    async request(route, params) {
      if (putStatus !== 200) throw Object.assign(new Error('boom'), { status: putStatus });
      puts.push({ route, params });
      return { status: 200 };
    },
  };
}

function ghPages(entries) {
  const files = {
    'data/ci/index.json': { schema_version: 1, track_name: 'ci', last_updated: 0, runs: entries.map((e) => ({ date: '2026/12/18', run_id: e.run_id, run_attempt: 1 })) },
  };
  for (const e of entries) files[`data/ci/2026/12/18/${e.run_id}-1.json`] = e;
  return files;
}

const current = entry(50, 'feat', 'pull_request');
const stored = [entry(1, 'main', 'push'), entry(2, 'main', 'push', 'failure'), entry(3, 'feat', 'pull_request'), entry(4, 'other', 'pull_request'), entry(5, 'main', 'pull_request'), current];

test('loadHistory は基準ブランチの成功 run と同じ PR ブランチの run だけを集める', async () => {
  const octokit = fakeOctokit(ghPages(stored));
  const history = await loadHistory({ octokit, owner: 'o', repo: 'r', ghPagesBranch: 'gh-pages', trackName: 'ci', current, baselineBranch: 'main', prBranch: 'feat', baselineLimit: 20 });
  assert.deepEqual(history.baseline.map((e) => e.run_id), [1]);
  assert.deepEqual(history.prRuns.map((e) => e.run_id), [3]);
});

test('loadHistory は index が無ければ空を返す', async () => {
  const history = await loadHistory({ octokit: fakeOctokit({}), owner: 'o', repo: 'r', ghPagesBranch: 'gh-pages', trackName: 'ci', current, baselineBranch: 'main', prBranch: 'feat', baselineLimit: 20 });
  assert.deepEqual(history, { baseline: [], prRuns: [] });
});

const inputs = { token: 't', ghPagesBranch: 'gh-pages', trackName: 'ci', prArtifact: true, baselineBranch: null, reportLanguage: 'en', dashboardUrl: null };
const prContext = { eventName: 'pull_request', serverUrl: 'https://github.com', payload: { pull_request: { number: 9, head: { sha: 'headsha', ref: 'feat' } }, repository: { default_branch: 'main' } } };

test('publishPrReport は head commit に紐づけて HTML を PUT する', async () => {
  const octokit = fakeOctokit(ghPages(stored));
  await publishPrReport({ octokit, owner: 'o', repo: 'r', inputs, entry: current, context: prContext });
  assert.equal(octokit.puts.length, 1);
  const { route, params } = octokit.puts[0];
  assert.equal(route, 'PUT /repos/{owner}/{repo}/pulls/{pull_number}/artifacts/{name}');
  assert.equal(params.pull_number, 9);
  assert.equal(params.name, 'ghtrack-ci');
  assert.equal(params.type, 'embedded_html');
  assert.equal(params.commit_oid, 'headsha');
  assert.match(params.body, /^<!doctype html>/);
  assert.match(params.body, /https:\/\/o.github.io\/r\//);
});

test('publishPrReport は pull_request 以外では何もしない', async () => {
  const octokit = fakeOctokit(ghPages(stored));
  await publishPrReport({ octokit, owner: 'o', repo: 'r', inputs, entry: current, context: { ...prContext, eventName: 'push' } });
  assert.equal(octokit.puts.length, 0);
});

test('publishPrReport は公開に失敗しても例外を投げない', async () => {
  const octokit = fakeOctokit(ghPages(stored), { putStatus: 403 });
  await assert.doesNotReject(publishPrReport({ octokit, owner: 'o', repo: 'r', inputs, entry: current, context: prContext }));
});
