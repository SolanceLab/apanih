// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// A store install carries only plugin/. Copy only that, then run what SKILL.md says from another folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, readdirSync, existsSync, cpSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = mkdtempSync(join(tmpdir(), 'apanih-install-'));
const installed = join(tmp, 'cache', 'apanih');
cpSync(join(repo, 'plugin'), installed, { recursive: true });
const skillDir = join(installed, 'skills', 'apanih');
const text = readFileSync(join(skillDir, 'SKILL.md'), 'utf8');
// <apanih-dir> = two folders up from the folder that holds SKILL.md
const apanihDir = resolve(skillDir, '..', '..');
const scripts = [...new Set([...text.matchAll(/node '<apanih-dir>\/(src\/[\w.-]+\.js)'/g)].map((m) => m[1]))];

test('the copied plugin has the runtime and its module type', () => {
  assert.ok(scripts.includes('src/run.js') && scripts.includes('src/records-cli.js'));
  for (const s of scripts) assert.ok(existsSync(join(apanihDir, s)), s);
  assert.equal(JSON.parse(readFileSync(join(apanihDir, 'package.json'), 'utf8')).type, 'module');
});

test('SKILL.md has no clone step and no cd into the plugin folder', () => {
  assert.ok(!/cloned/i.test(text));
  assert.match(text, /never from `<apanih-dir>`/);
});

test('run.js starts from the copy without a missing-module error', () => {
  const cwd = join(tmp, 'work'); mkdirSync(cwd);
  const r = spawnSync('node', [join(apanihDir, 'src/run.js')], { cwd, encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /usage/);
  assert.ok(!/ERR_MODULE_NOT_FOUND|Cannot find/.test(r.stderr));
});

test('append and connections work from a separate working folder; nothing lands in the plugin copy', () => {
  const cwd = join(tmp, 'user-work'); mkdirSync(cwd);
  const before = readdirSync(installed, { recursive: true }).sort();
  const env = { ...process.env }; delete env.APANIH_CONFIG;
  const cli = join(apanihDir, 'src/records-cli.js');
  const entry = join(cwd, 'entry.json');
  writeFileSync(entry, JSON.stringify({ url: 'https://y/a', id: 'a', extractor: 'Youtube', uploader: 'WPU', title: 'old', topic_words: ['x'], verdict: 'NEW', verdict_reason: 'r', pack: 'p' }));
  const a = spawnSync('node', [cli, 'append', entry], { cwd, env, encoding: 'utf8' });
  assert.equal(a.status, 0, a.stderr);
  assert.ok(existsSync(join(cwd, 'apanih-records')), 'records go in the working folder');
  const man = join(cwd, 'manifest.json');
  writeFileSync(man, JSON.stringify({ meta: { extractor: 'Youtube', id: 'b', uploader: 'wpu', title: 'new' } }));
  const c = spawnSync('node', [cli, 'connections', man], { cwd, env, encoding: 'utf8' });
  assert.equal(c.status, 0, c.stderr);
  assert.equal(JSON.parse(c.stdout).follow_up.length, 1, 'connections reads the record append wrote');
  assert.deepEqual(readdirSync(installed, { recursive: true }).sort(), before, 'plugin copy untouched');
});

// The real installer: a local git-subdir marketplace and a throwaway CLAUDE_CONFIG_DIR. Nothing is pushed or published.
const hasClaude = spawnSync('claude', ['--version'], { encoding: 'utf8' }).status === 0;
test('Claude Code marketplace install carries the runtime and it runs from the working folder', { skip: !hasClaude && 'claude CLI not installed' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'apanih-mkt-'));
  const srcRepo = join(root, 'src-repo');
  const mkt = join(root, 'mkt');
  const cfg = join(root, 'cfg');
  const cwd = join(root, 'user-work');
  for (const d of [srcRepo, join(mkt, '.claude-plugin'), cfg, cwd]) mkdirSync(d, { recursive: true });
  cpSync(join(repo, 'plugin'), join(srcRepo, 'plugin'), { recursive: true });
  const git = (...a) => spawnSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...a], { cwd: srcRepo, encoding: 'utf8' });
  assert.equal(git('init', '-q', '-b', 'main').status, 0);
  assert.equal(git('add', '-A').status, 0);
  assert.equal(git('commit', '-q', '-m', 'fixture').status, 0);
  writeFileSync(join(mkt, '.claude-plugin', 'marketplace.json'), JSON.stringify({
    name: 'fixture', owner: { name: 'test' },
    plugins: [{ name: 'apanih', source: { source: 'git-subdir', url: `file://${srcRepo}`, path: 'plugin', ref: 'main' } }],
  }));
  const env = { ...process.env, CLAUDE_CONFIG_DIR: cfg }; delete env.APANIH_CONFIG;
  const add = spawnSync('claude', ['plugin', 'marketplace', 'add', mkt], { env, encoding: 'utf8' });
  assert.equal(add.status, 0, add.stdout + add.stderr);
  const inst = spawnSync('claude', ['plugin', 'install', 'apanih@fixture'], { env, encoding: 'utf8' });
  assert.equal(inst.status, 0, inst.stdout + inst.stderr);

  const cache = join(cfg, 'plugins', 'cache', 'fixture', 'apanih');
  const skill = readdirSync(cache, { recursive: true }).find((p) => p.endsWith(join('skills', 'apanih', 'SKILL.md')));
  assert.ok(skill, 'installed skill found in the cache');
  const dir = resolve(cache, skill, '..', '..', '..');
  for (const s of scripts) assert.ok(existsSync(join(dir, s)), `installed copy has ${s}`);
  const before = readdirSync(dir, { recursive: true }).sort();

  const cli = join(dir, 'src/records-cli.js');
  const entry = join(cwd, 'entry.json');
  writeFileSync(entry, JSON.stringify({ url: 'https://y/a', id: 'a', extractor: 'Youtube', uploader: 'WPU', title: 'old', topic_words: ['x'], verdict: 'NEW', verdict_reason: 'r', pack: 'p' }));
  const a = spawnSync('node', [cli, 'append', entry], { cwd, env, encoding: 'utf8' });
  assert.equal(a.status, 0, a.stderr);
  assert.ok(existsSync(join(cwd, 'apanih-records')), 'records land in the working folder');
  const man = join(cwd, 'manifest.json');
  writeFileSync(man, JSON.stringify({ meta: { extractor: 'Youtube', id: 'b', uploader: 'wpu', title: 'new' } }));
  const c = spawnSync('node', [cli, 'connections', man], { cwd, env, encoding: 'utf8' });
  assert.equal(c.status, 0, c.stderr);
  assert.equal(JSON.parse(c.stdout).follow_up.length, 1);
  const r = spawnSync('node', [join(dir, 'src/run.js')], { cwd, env, encoding: 'utf8' });
  assert.match(r.stderr, /usage/);
  assert.ok(!/ERR_MODULE_NOT_FOUND|Cannot find/.test(r.stderr));
  assert.deepEqual(readdirSync(dir, { recursive: true }).sort(), before, 'installed plugin copy untouched');
});
