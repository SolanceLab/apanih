// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { test } from 'node:test';
import assert from 'node:assert';
import { checkAccuracy, videoIdFromUrl, contentCheck, validateUrl } from '../plugin/src/accuracy.js';
import { bundle } from './helpers.js';

test('good public links pass', () => {
  for (const u of ['https://www.youtube.com/shorts/w-KK-K1Ieus', 'http://youtu.be/abc', 'https://www.tiktok.com/@a/video/123'])
    assert.ok(validateUrl(u).ok, u);
});
test('bad links rejected', () => {
  for (const u of ['http://localhost/x', 'https://127.0.0.1/x', 'http://192.168.1.5/a', 'http://10.0.0.1/', 'https://169.254.169.254/',
    'https://user:pw@youtube.com/x', 'https://youtube.com/a b', 'ftp://youtube.com/x', 'file:///etc/passwd', 'javascript:alert(1)',
    'http://foo.local/x', 'http://svc.internal/x', 'http://[::1]/x', 'http://2130706433/', 'http://0x7f.0.0.1/', 'http://intranet/x', '', 'not a url'])
    assert.equal(validateUrl(u).ok, false, u);
});

const meta = { id: 'w-KK-K1Ieus', title: 'Pakai AI Tapi Malah', duration: 82, uploader: 'WPU' };
const url = 'https://www.youtube.com/watch?v=w-KK-K1Ieus';
const run = (b, m = meta) => checkAccuracy({ requestedUrl: url, meta: m, bundle: b });

const thumb = 'https://i.ytimg.com/vi/w-KK-K1Ieus/maxresdefault.jpg';
const withThumb = (o = {}) => bundle({ metadata: { ...bundle().metadata, thumbnailUrl: thumb, ...o } });
test('matching id and title pass', () => assert.equal(run(withThumb()).ok, true));
test('link echo alone is not proof', () => {
  const r = run(bundle());
  assert.equal(r.checks.find((c) => c.name === 'same-video').pass, false);
  assert.match(r.checks.find((c) => c.name === 'same-video').detail, /not proven/);
});
test('same title, different video via thumbnail-less echo of other link fails', () => {
  assert.equal(run(withThumb({ url: 'https://www.youtube.com/shorts/OTHER000000' })).ok, false);
});
test('direct media: filename-only identity is not proven', () => {
  const b = { metadata: { platform: 'direct', title: 'walkthrough.mp4', url: 'https://cdn.example.com/a/walkthrough.mp4' }, frames: [{}] };
  const r = checkAccuracy({ requestedUrl: b.metadata.url, meta: { id: 'walkthrough', title: 'walkthrough', url: b.metadata.url }, bundle: b });
  const c = r.checks.find((x) => x.name === 'same-video');
  assert.equal(c.pass, false);
  assert.match(c.detail, /not proven/);
  assert.equal(r.checks.find((x) => x.name === 'same-title').pass, true);
});
test('direct media: an independent engine id is honoured, match or conflict', () => {
  const mk = (id) => ({ metadata: { platform: 'direct', id, title: 'walkthrough.mp4', url: 'https://cdn.example.com/a/walkthrough.mp4' }, frames: [{}] });
  const m = { id: 'walkthrough', title: 'walkthrough', url: 'https://cdn.example.com/a/walkthrough.mp4' };
  assert.equal(checkAccuracy({ requestedUrl: m.url, meta: m, bundle: mk('walkthrough.mp4') }).ok, true);
  assert.equal(checkAccuracy({ requestedUrl: m.url, meta: m, bundle: mk('other') }).ok, false);
});
test('engine id that disagrees fails even when the thumbnail carries the id', () => {
  assert.equal(run(withThumb({ id: 'OTHER000000' })).ok, false);
});
const tt = (extra = {}) => ({ metadata: { platform: 'ytdlp', title: 'A clip about sambal recipes', duration: 30, uploader: 'someone',
  url: 'https://www.tiktok.com/@someone/video/7301', thumbnailUrl: 'https://p16.tiktokcdn.com/obj/abc~tplv.jpeg' }, ...extra });
const ttMeta = { id: '7301', extractor: 'TikTok', title: 'A clip about sambal recipes', description: 'sambal recipes at home', duration: 30, uploader: 'someone' };
const ttRun = (b, m = ttMeta) => checkAccuracy({ requestedUrl: b.metadata.url, meta: m, bundle: b });
test('TikTok/Instagram: echoed url, matching title/uploader/duration alone is NOT ok', () => {
  const r = ttRun(tt({ transcript: [{ text: 'hello there everyone' }] }));
  assert.equal(r.checks.find((c) => c.name === 'same-video').pass, false);
  assert.match(r.checks.find((c) => c.name === 'same-video').detail, /not proven: engine gives no independent id/);
  assert.equal(r.ok, false);
});
test('TikTok/Instagram: id not proven but content matches -> ok, labelled', () => {
  const r = ttRun(tt({ transcript: [{ text: 'today a sambal recipes walkthrough, easy recipes at home' }] }));
  assert.equal(r.ok, true);
  assert.equal(r.label, 'content-matched, id not proven');
  assert.equal(r.checks.find((c) => c.name === 'same-video').pass, false);
});
test('a positive id mismatch fails even when content matches', () => {
  const b = tt({ transcript: [{ text: 'sambal recipes at home' }] });
  b.metadata.url = 'https://www.tiktok.com/@someone/video/7302';
  assert.equal(ttRun(b).ok, false);
  assert.equal(ttRun({ ...tt({ transcript: [{ text: 'sambal recipes at home' }] }), metadata: { ...tt().metadata, id: '7302' } }).ok, false);
  assert.equal(ttRun({ ...tt({ transcript: [{ text: 'sambal recipes at home' }] }), metadata: { ...tt().metadata, extractor: 'Instagram', id: '7301' } }).ok, false);
});
test('content check fails with no overlap or no text', () => {
  assert.equal(contentCheck(ttMeta, tt({ transcript: [{ text: 'completely unrelated football match' }] })).pass, false);
  assert.equal(contentCheck(ttMeta, tt({ frames: [{}] })).pass, false);
});
test('different video id fails', () => {
  const r = run(withThumb({ url: 'https://www.youtube.com/shorts/OTHER000000' }));
  assert.equal(r.ok, false);
  assert.equal(r.checks.find((c) => c.name === 'same-video').pass, false);
});
test('title mismatch fails', () => {
  const r = run(withThumb({ title: 'Something else' }));
  assert.equal(r.checks.find((c) => c.name === 'same-title').pass, false);
  assert.equal(r.ok, false);
});
test('empty bundle fails', () => {
  const r = run(bundle({ transcript: [] }));
  assert.equal(r.checks.find((c) => c.name === 'bundle-content').pass, false);
});
test('frames alone are enough', () => assert.equal(run({ ...withThumb(), transcript: [], frames: [{}] }).ok, true));
test('missing bundle does not throw', () => assert.equal(checkAccuracy({ requestedUrl: url, meta, bundle: null }).ok, false));

test('id comes from the video path or field, not tracking parameters', () => {
  assert.equal(videoIdFromUrl('https://www.youtube.com/watch?v=abc&utm=w-KK-K1Ieus'), 'abc');
  assert.equal(videoIdFromUrl('https://www.youtube.com/shorts/abc?v=evil'), 'abc');
  assert.equal(videoIdFromUrl('https://www.youtube.com/embed/abc?v=evil'), 'abc');
  assert.equal(videoIdFromUrl('https://youtu.be/abc?si=xyz'), 'abc');
  assert.equal(videoIdFromUrl('https://www.youtube.com/shorts/abc'), 'abc');
  assert.equal(videoIdFromUrl('https://www.tiktok.com/@a/video/123?x=456'), '123');
  assert.equal(videoIdFromUrl('https://www.instagram.com/reel/Cx1/?igsh=zzz'), 'Cx1');
  const r = run(withThumb({ url: 'https://www.youtube.com/watch?v=OTHER000000&ref=w-KK-K1Ieus' }));
  assert.equal(r.checks.find((c) => c.name === 'same-video').pass, false);
});

test('thumbnail of another YouTube video fails even when the echoed link and words match', () => {
  const b = bundle({ metadata: { ...bundle().metadata, thumbnailUrl: 'https://i.ytimg.com/vi/OTHER000000/maxresdefault.jpg' },
    transcript: [{ time: '0:00', text: 'pakai malah tapi', endTime: '0:01' }] });
  const r = run(b);
  assert.equal(r.ok, false);
  assert.match(r.checks.find((c) => c.name === 'same-video').detail, /OTHER000000/);
});
test('an id-shaped segment on an unrecognised host is not proof', () => {
  const b = bundle({ metadata: { ...bundle().metadata, thumbnailUrl: 'https://cdn.example.com/vi/w-KK-K1Ieus/x.jpg' } });
  assert.equal(run(b).checks.find((c) => c.name === 'same-video').pass, false);
});
test('direct media: encoded filename title matches the decoded one', () => {
  const b = { metadata: { platform: 'direct', title: 'Pakai%20Sambal.mp4', url: 'https://cdn.example.com/a/Pakai%20Sambal.mp4' }, frames: [{}] };
  const r = checkAccuracy({ requestedUrl: 'https://cdn.example.com/a/Pakai%20Sambal.mp4', meta: { id: 'Pakai Sambal', title: 'Pakai Sambal' }, bundle: b });
  assert.equal(r.checks.find((c) => c.name === 'same-title').pass, true);
});
