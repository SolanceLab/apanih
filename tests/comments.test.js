// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { test } from 'node:test';
import assert from 'node:assert';
import { createServer } from 'node:http';
import { execFile, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getComments } from '../plugin/src/comments.js';
import { bundle, tmp, fakeBin, ytdlpJson } from './helpers.js';

const ytComments = [{ text: 'great video', like_count: 3, author: 'Jane Doe', author_id: 'UC123', author_is_uploader: false, timestamp: 1700000000 },
  { text: 'thanks all', like_count: 1, author: '@creator', author_is_uploader: true, timestamp: 1700000100 }];
const TOKEN = 'apify_api_SECRETTOKEN123';

function ytdlp(extra) {
  const d = tmp();
  const bin = fakeBin(d, 'yt-dlp', { stdout: JSON.stringify({ comments: ytComments, ...extra }) });
  process.env.APANIH_YTDLP = bin;
  return bin;
}

test('youtube: returned via yt-dlp, names stripped, count capped in argv', async () => {
  const bin = ytdlp();
  const r = await getComments('https://www.youtube.com/watch?v=x', { extractor: 'Youtube', comment_count: 2 }, { max: 25 });
  assert.equal(r.status, 'returned');
  assert.equal(r.source, 'yt-dlp');
  assert.deepEqual(r.comments[0], { text: 'great video', likes: 3, author_is_creator: false, replies: null, at: '2023-11-14T22:13:20.000Z' });
  assert.equal(r.comments[1].author_is_creator, true);
  assert.ok(!/Jane|UC123|@creator/.test(JSON.stringify(r)));
  const argv = JSON.parse(readFileSync(bin + '.argv', 'utf8'));
  assert.ok(argv.includes('youtube:max_comments=25,all,0,0') && argv.includes('--write-comments') && argv.includes('--ignore-config'));
  assert.deepEqual(argv.slice(-2), ['--', 'https://www.youtube.com/watch?v=x']);
});

test('instagram: returned via yt-dlp', async () => {
  ytdlp();
  const r = await getComments('https://www.instagram.com/reel/abc/', { extractor: 'Instagram', comment_count: 9 });
  assert.equal(r.status, 'returned');
  assert.equal(r.comments.length, 2);
});

test('tiktok without a token: count only', async () => {
  const realFetch = globalThis.fetch; let called = 0; globalThis.fetch = async () => { called++; throw new Error('no network'); };
  const r = await getComments('https://www.tiktok.com/@a/video/1', { extractor: 'TikTok', comment_count: 40 }, { apifyToken: '' });
  assert.equal(r.status, 'count-only');
  assert.equal(r.count_on_platform, 40);
  assert.deepEqual(r.comments, []);
  globalThis.fetch = realFetch;
  assert.equal(called, 0, 'no Apify call without a token');
});

test('other platform: count only', async () => {
  assert.equal((await getComments('https://x.test/v', { extractor: 'Generic', comment_count: 3 })).status, 'count-only');
});

test('zero platform count: empty', async () => {
  assert.equal((await getComments('https://www.tiktok.com/@a/video/1', { extractor: 'TikTok', comment_count: 0 }, { apifyToken: TOKEN })).status, 'empty');
});

test('yt-dlp failure: unavailable, no throw', async () => {
  const d = tmp();
  process.env.APANIH_YTDLP = fakeBin(d, 'yt-dlp', { stdout: '', code: 1 });
  const r = await getComments('https://www.youtube.com/watch?v=x', { extractor: 'Youtube', comment_count: 2 });
  assert.equal(r.status, 'unavailable');
  assert.match(r.note, /could not be fetched/);
});

async function withApify(handler, fn) {
  const seen = [];
  const srv = createServer((req, res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { seen.push({ url: req.url, auth: req.headers.authorization, body: b }); handler(res); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  process.env.APANIH_APIFY_BASE = `http://127.0.0.1:${srv.address().port}`;
  try { return await fn(seen); } finally { srv.close(); delete process.env.APANIH_APIFY_BASE; }
}

test('apify base: a non-loopback override is ignored, the token never leaves for another host', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o) => { calls.push({ u: String(u), auth: o?.headers?.authorization }); return new Response('[]'); };
  process.env.APANIH_APIFY_BASE = 'https://evil.example';
  try { await getComments('https://www.tiktok.com/@a/video/1', { extractor: 'TikTok', comment_count: 1 }, { apifyToken: TOKEN }); }
  finally { globalThis.fetch = realFetch; delete process.env.APANIH_APIFY_BASE; }
  assert.equal(calls.length, 1);
  assert.ok(calls[0].u.startsWith('https://api.apify.com/v2/acts/'), calls[0].u);
});

test('tiktok through the CLI with a token: returned via Apify, token only in the Authorization header', async () => {
  const items = [{ text: 'x'.repeat(900), diggCount: 7, uniqueId: 'someone', replyCommentTotal: 2, createTimeISO: '2026-01-01T00:00:00.000Z', authorIsCreator: false }];
  const tt = 'https://www.tiktok.com/@a/video/1';
  await withApify((res) => res.end(JSON.stringify(items)), async (seen) => {
    const d = tmp();
    const npx = fakeBin(d, 'npx', { stdout: JSON.stringify(bundle({ metadata: { platform: 'tiktok', title: 'T', duration: 82, url: tt } })) });
    const yt = fakeBin(d, 'yt-dlp', { stdout: ytdlpJson({ extractor_key: 'TikTok', id: '1', webpage_url: tt, comment_count: 1 }) });
    const out = join(d, 'out');
    const run = fileURLToPath(new URL('../plugin/src/run.js', import.meta.url));
    const r = await new Promise((resolve) => execFile(process.execPath, [run, tt, '--out', out],
      { env: { ...process.env, APANIH_NPX: npx, APANIH_YTDLP: yt, APIFY_TOKEN: TOKEN }, encoding: 'utf8' }, (err, stdout, stderr) => resolve({ stdout, stderr })));
    const m = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
    assert.deepEqual(m.comments, { status: 'returned', source: 'apify', count_on_platform: 1, returned: 1 }, r.stderr);
    const c = JSON.parse(readFileSync(join(out, 'comments.json'), 'utf8'));
    assert.equal(c.comments[0].text.length, 500);
    assert.equal(c.comments[0].likes, 7);
    assert.equal(c.comments[0].replies, 2);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].auth, `Bearer ${TOKEN}`);
    assert.ok(!seen[0].url.includes(TOKEN) && !seen[0].body.includes(TOKEN));
    assert.match(seen[0].url, /clockworks~tiktok-comments-scraper\/run-sync-get-dataset-items$/);
    assert.deepEqual(JSON.parse(seen[0].body), { postURLs: [tt], commentsPerPost: 50 });
    for (const bin of [npx, yt]) assert.ok(!readFileSync(bin + '.argv', 'utf8').includes(TOKEN), 'token in child argv');
    for (const f of readdirSync(out)) assert.ok(!readFileSync(join(out, f), 'utf8').includes(TOKEN), `token in ${f}`);
    assert.ok(!r.stdout.includes(TOKEN) && !r.stderr.includes(TOKEN) && !JSON.stringify(m).includes('someone'));
  });
});

test('Apify error: unavailable, token not in the note', async () => {
  await withApify((res) => { res.statusCode = 500; res.end('boom'); }, async () => {
    const r = await getComments('https://www.tiktok.com/@a/video/1', { extractor: 'TikTok', comment_count: 5 }, { apifyToken: TOKEN });
    assert.equal(r.status, 'unavailable');
    assert.ok(!JSON.stringify(r).includes(TOKEN));
  });
});

test('run.js writes comments.json (0600) and a manifest summary; token stays out of both', () => {
  const d = tmp();
  const npx = fakeBin(d, 'npx', { stdout: JSON.stringify(bundle({ metadata: { ...bundle().metadata, thumbnailUrl: 'https://i.ytimg.com/vi/w-KK-K1Ieus/x.jpg' } })) });
  const yt = fakeBin(d, 'yt-dlp', { stdout: ytdlpJson({ extractor_key: 'Youtube', comments: ytComments }) });
  const out = join(d, 'out');
  const run = fileURLToPath(new URL('../plugin/src/run.js', import.meta.url));
  const r = spawnSync(process.execPath, [run, 'https://www.youtube.com/watch?v=w-KK-K1Ieus', '--out', out],
    { env: { ...process.env, APANIH_NPX: npx, APANIH_YTDLP: yt, APIFY_TOKEN: TOKEN }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const m = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
  assert.deepEqual(m.comments, { status: 'returned', source: 'yt-dlp', count_on_platform: 2, returned: 2 });
  assert.ok(m.files.includes('comments.json'));
  const raw = readFileSync(join(out, 'comments.json'), 'utf8');
  assert.ok(!raw.includes(TOKEN) && !JSON.stringify(m).includes(TOKEN) && !raw.includes('Jane'));
});


test('child programs never receive the Apify key', async () => {
  const { childEnv } = await import('../plugin/src/exec.js');
  const e = childEnv({ PATH: '/bin', APIFY_TOKEN: 'fake', apify_token: 'fake2', APANIH_APIFY_TOKEN: 'fake3', HOME: '/h' });
  assert.deepEqual(Object.keys(e).sort(), ['HOME', 'PATH']);
});

test('a malformed Apify response leaves no response content in the note', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"author":Jane}', { status: 200, headers: { 'content-type': 'application/json' } });
  try {
    const r = await getComments('https://www.tiktok.com/@a/video/1', { extractor: 'TikTok', comment_count: 3 }, { apifyToken: 'fake-test-token' });
    assert.equal(r.status, 'unavailable');
    assert.ok(!r.note.includes('Jane') && !r.note.includes('fake-test-token'));
  } finally { globalThis.fetch = realFetch; }
});

test('an Apify comment that echoes the key never carries it into the result', async () => {
  const realFetch = globalThis.fetch;
  const key = 'fake-test-key-' + 'x'.repeat(40);
  globalThis.fetch = async () => new Response(JSON.stringify([
    { text: 'y'.repeat(480) + key + 'tail', diggCount: 1 },          // the key straddles the 500-char cut
    { text: ['in an array ', key], diggCount: 2 },                     // text arriving as an array
  ]), { status: 200, headers: { 'content-type': 'application/json' } });
  try {
    const r = await getComments('https://www.tiktok.com/@a/video/1', { extractor: 'TikTok', comment_count: 1 }, { apifyToken: key });
    assert.equal(r.status, 'returned');
    assert.ok(!JSON.stringify(r).includes(key.slice(0, 20)));
    assert.ok(!JSON.stringify(r).includes(key.slice(0, 12)));
    assert.ok(r.comments[1].text.includes('[redacted]'));
  } finally { globalThis.fetch = realFetch; }
});
