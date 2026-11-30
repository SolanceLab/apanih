// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, existsSync, cpSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmp } from './helpers.js';

const here = dirname(fileURLToPath(import.meta.url));
const pluginSrc = join(here, '..', 'plugin');

const SITE = `import json, os, urllib.request
class _R:
    def __init__(self, b): self.b = b
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def read(self, size=-1): return self.b
def _fake(url, timeout=None, *a, **k):
    with open(os.environ["FAKE_COUNT"], "a") as f: f.write("x")
    return _R(json.dumps({"name": "apanih", "version": os.environ["FAKE_REMOTE"]}).encode("utf-8"))
urllib.request.urlopen = _fake
`;

function run(remote, extraEnv = {}) {
  const root = tmp();
  const copy = join(root, 'plugin');
  cpSync(pluginSrc, copy, { recursive: true });
  const site = join(root, 'site');
  mkdirSync(site);
  writeFileSync(join(site, 'sitecustomize.py'), SITE);
  const count = join(root, 'count');
  writeFileSync(count, '');
  const hooks = JSON.parse(readFileSync(join(copy, 'hooks', 'hooks.json'), 'utf8'));
  const command = hooks.hooks.SessionStart[0].hooks[0].command;
  const env = { ...process.env, CLAUDE_PLUGIN_ROOT: copy, CLAUDE_PLUGIN_DATA: join(root, 'data'),
    PYTHONPATH: site, FAKE_COUNT: count, FAKE_REMOTE: remote };
  delete env.PLUGIN_UPDATE_CHECK; delete env.CLAUDE_PLUGIN_OPTION_UPDATE_CHECK;
  Object.assign(env, extraEnv);
  const r = spawnSync('sh', ['-c', command], { env, encoding: 'utf8' });
  return { stdout: r.stdout, fetches: readFileSync(count, 'utf8').length };
}

test('enabled, newer remote: one fetch and a notice', () => {
  const r = run('9.9.9');
  assert.equal(r.fetches, 1);
  const msg = JSON.parse(r.stdout).systemMessage;
  assert.match(msg, /0\.1\.1/);
  assert.match(msg, /9\.9\.9/);
});

test('enabled, same version: one fetch and no output', () => {
  const r = run('0.1.1');
  assert.equal(r.fetches, 1);
  assert.equal(r.stdout, '');
});

test('update_check option false: no fetch', () => {
  const r = run('9.9.9', { CLAUDE_PLUGIN_OPTION_UPDATE_CHECK: 'false' });
  assert.equal(r.fetches, 0);
  assert.equal(r.stdout, '');
});

test('PLUGIN_UPDATE_CHECK=0: no fetch', () => {
  const r = run('9.9.9', { PLUGIN_UPDATE_CHECK: '0' });
  assert.equal(r.fetches, 0);
  assert.equal(r.stdout, '');
});

test('public file carries no private wording', () => {
  const s = readFileSync(join(pluginSrc, 'hooks', 'update_check.py'), 'utf8');
  assert.ok(!s.includes(String.fromCharCode(67, 104, 97, 100, 114, 105, 101, 110)));
  assert.ok(!s.includes(['All rights', 'reserved'].join(' ')));
});
