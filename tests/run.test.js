// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { test } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripPlaylist, languageFlags } from '../plugin/src/meta.js';
import { ENGINE_VERSION, engineArgs } from '../plugin/src/engine.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { bundle, tmp, fakeBin, ytdlpJson } from './helpers.js';

const RUN = fileURLToPath(new URL('../plugin/src/run.js', import.meta.url));
const URL1 = 'https://www.youtube.com/watch?v=w-KK-K1Ieus';

test('language mapping', () => {
  assert.deepEqual(languageFlags('id'), { language: 'id', ocrLanguage: 'ind+eng' });
  assert.deepEqual(languageFlags('en-US'), { language: 'en', ocrLanguage: 'eng' });
  assert.deepEqual(languageFlags('pt-BR'), { language: 'pt', ocrLanguage: 'por+eng' });
  assert.deepEqual(languageFlags('xx'), { language: null, ocrLanguage: null });
  assert.deepEqual(languageFlags(undefined), { language: null, ocrLanguage: null });
});

test('engine argv: URL is its own element, pinned version, language flags', () => {
  const a = engineArgs('https://x.com/v?a=1&b=2;rm', '/o', { language: 'id', ocrLanguage: 'ind+eng' });
  assert.ok(a.includes('https://x.com/v?a=1&b=2;rm'));
  assert.ok(a.includes(`mcp-video-analyzer@${ENGINE_VERSION}`));
  assert.equal(a[a.indexOf('--language') + 1], 'id');
  assert.equal(a[a.indexOf('--ocr-language') + 1], 'ind+eng');
  assert.ok(!engineArgs('https://x.com/v', '/o').includes('--language'));
});

const good = () => bundle({ metadata: { ...bundle().metadata, thumbnailUrl: 'https://i.ytimg.com/vi/w-KK-K1Ieus/x.jpg' } });
function go({ b = good(), meta = ytdlpJson(), npxCode = 0, url = URL1 } = {}) {
  const d = tmp();
  const npx = fakeBin(d, 'npx', { stdout: JSON.stringify(b), code: npxCode });
  const yt = fakeBin(d, 'yt-dlp', { stdout: meta });
  const out = join(d, 'out');
  const r = spawnSync(process.execPath, [RUN, url, '--out', out], { env: { ...process.env, APANIH_NPX: npx, APANIH_YTDLP: yt }, encoding: 'utf8' });
  return { r, out, npx, yt };
}

test('exit 0 with manifest, language flags passed to engine', () => {
  const { r, out, npx, yt } = go();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout.trim()).ok, true);
  const m = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
  assert.equal(m.requested_url, URL1);
  assert.equal(m.engine_version, '0.12.0');
  assert.equal(m.transcript_check.verdict, 'speech');
  assert.equal(m.transcript_trusted, true);
  assert.equal(m.language, 'id');
  assert.equal(m.ocr_language, 'ind+eng');
  assert.equal(m.meta.id, 'w-KK-K1Ieus');
  assert.equal(m.accuracy.ok, true);
  assert.ok(m.files.includes('analyzer.json') && m.files.includes('engine.log'));
  assert.ok(m.started_at && m.finished_at);
  const argv = JSON.parse(readFileSync(npx + '.argv', 'utf8'));
  assert.ok(argv.includes(URL1));
  assert.equal(argv[argv.indexOf('--language') + 1], 'id');
  assert.equal(readFileSync(npx + '.env', 'utf8'), 'id');
  assert.ok(argv.includes('mcp-video-analyzer@0.12.0'));
  const ya = JSON.parse(readFileSync(yt + '.argv', 'utf8'));
  assert.deepEqual(ya.slice(-2), ['--', URL1]);
  assert.ok(ya.includes('--ignore-config') && ya.includes('--no-playlist'));
});

test('missing language: no flags, language null', () => {
  const { r, out, npx } = go({ meta: ytdlpJson({ language: null }) });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8')).language, null);
  assert.ok(!JSON.parse(readFileSync(npx + '.argv', 'utf8')).includes('--language'));
});

test('exit 2 when accuracy fails, bundle kept', () => {
  const { r, out } = go({ b: bundle({ metadata: { title: 'Pakai AI Tapi Malah', thumbnailUrl: 'https://i.ytimg.com/vi/w-KK-K1Ieus/x.jpg', url: 'https://www.youtube.com/shorts/OTHER000000' } }) });
  assert.equal(r.status, 2);
  assert.ok(JSON.parse(r.stdout.trim()).failed.includes('same-video'));
  assert.ok(existsSync(join(out, 'analyzer.json')));
  assert.equal(JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8')).accuracy.ok, false);
});

test('exit 1 on bad URL, engine crash', () => {
  const bad = go({ url: 'http://localhost/x' });
  assert.equal(bad.r.status, 1);
  assert.match(bad.r.stderr, /bad link/);
  const crash = go({ npxCode: 3 });
  assert.equal(crash.r.status, 1);
  assert.match(crash.r.stderr, /engine failed/);
});

test('engine gets the canonical link; requested link kept', () => {
  const share = 'https://vm.tiktok.com/ZMabc123/';
  const { r, out, npx } = go({ url: share, meta: ytdlpJson({ id: 'w-KK-K1Ieus', webpage_url: URL1 }) });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(JSON.parse(readFileSync(npx + '.argv', 'utf8')).includes(URL1));
  assert.ok(!JSON.parse(readFileSync(npx + '.argv', 'utf8')).includes(share));
  assert.equal(JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8')).requested_url, share);
});

test('resolved link that is private is a hard error', () => {
  const { r } = go({ meta: ytdlpJson({ webpage_url: 'http://127.0.0.1/x' }) });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /resolved link rejected/);
});

test('occupied output folder is refused and left untouched', () => {
  const d = tmp();
  const out = join(d, 'out');
  mkdirSync(out);
  writeFileSync(join(out, 'manifest.json'), 'OLD');
  const npx = fakeBin(d, 'npx', { stdout: JSON.stringify(bundle()) });
  const yt = fakeBin(d, 'yt-dlp', { stdout: ytdlpJson() });
  const r = spawnSync(process.execPath, [RUN, URL1, '--out', out], { env: { ...process.env, APANIH_NPX: npx, APANIH_YTDLP: yt }, encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not empty/);
  assert.equal(readFileSync(join(out, 'manifest.json'), 'utf8'), 'OLD');
});

test('playlist parameters are stripped for the engine; claim file blocks a second run', () => {
  assert.equal(stripPlaylist('https://www.youtube.com/watch?v=abc&list=PL1&index=3'), 'https://www.youtube.com/watch?v=abc');
  const d = tmp();
  const out = join(d, 'out');
  mkdirSync(out);
  writeFileSync(join(out, '.apanih-claim'), '1');
  const env = { ...process.env, APANIH_NPX: fakeBin(d, 'npx', { stdout: '{}' }), APANIH_YTDLP: fakeBin(d, 'yt-dlp', { stdout: ytdlpJson() }) };
  const r = spawnSync(process.execPath, [RUN, URL1, '--out', out], { env, encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not empty/);
});

test('output folder and files are owner-only, also in an existing empty folder', async () => {
  const { statSync, readdirSync } = await import('node:fs');
  const a = go();
  assert.equal(statSync(a.out).mode & 0o777, 0o700);
  for (const f of readdirSync(a.out)) if (statSync(join(a.out, f)).isFile()) assert.equal(statSync(join(a.out, f)).mode & 0o777, 0o600, f);
  const d = tmp();
  const out = join(d, 'out');
  mkdirSync(out, { mode: 0o755 });
  const npx = fakeBin(d, 'npx', { stdout: JSON.stringify(good()) });
  const yt = fakeBin(d, 'yt-dlp', { stdout: ytdlpJson() });
  const r = spawnSync(process.execPath, [RUN, URL1, '--out', out], { env: { ...process.env, APANIH_NPX: npx, APANIH_YTDLP: yt }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(statSync(out).mode & 0o777, 0o700);
  assert.equal(statSync(join(out, 'manifest.json')).mode & 0o777, 0o600);
  assert.equal(statSync(join(out, 'analyzer.json')).mode & 0o777, 0o600);
});

test('existing output folder: group-writable, symlink and foreign-looking folders are refused', async () => {
  const { chmodSync, symlinkSync } = await import('node:fs');
  const d = tmp();
  const env = { ...process.env, APANIH_NPX: fakeBin(d, 'npx', { stdout: JSON.stringify(good()) }), APANIH_YTDLP: fakeBin(d, 'yt-dlp', { stdout: ytdlpJson() }) };
  const shared = join(d, 'shared');
  mkdirSync(shared);
  chmodSync(shared, 0o775);
  const a = spawnSync(process.execPath, [RUN, URL1, '--out', shared], { env, encoding: 'utf8' });
  assert.equal(a.status, 1);
  assert.match(a.stderr, /writable by others/);
  const real = join(d, 'real');
  mkdirSync(real, { mode: 0o700 });
  symlinkSync(real, join(d, 'link'));
  const b = spawnSync(process.execPath, [RUN, URL1, '--out', join(d, 'link')], { env, encoding: 'utf8' });
  assert.equal(b.status, 1);
  assert.match(b.stderr, /not a folder/);
  assert.deepEqual((await import('node:fs')).readdirSync(real), []);
});

test('files are created exclusively: an existing file is never overwritten', async () => {
  const { runEngine } = await import('../plugin/src/engine.js');
  const d = tmp();
  writeFileSync(join(d, 'engine.log'), 'KEEP');
  process.env.APANIH_NPX = fakeBin(d, 'npx', { stdout: '{}' });
  await assert.rejects(runEngine('https://youtu.be/abc', d), /EEXIST/);
  assert.equal(readFileSync(join(d, 'engine.log'), 'utf8'), 'KEEP');
});

test('refuses an output path that other users can replace entries in', async () => {
  const { chmodSync } = await import('node:fs');
  const base = tmp();
  chmodSync(base, 0o777);
  const r = spawnSync(process.execPath, [RUN, URL1, '--out', join(base, 'out')], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /others can replace/);
  assert.ok(!existsSync(join(base, 'out')));
});
