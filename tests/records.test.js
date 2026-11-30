// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { test } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync, symlinkSync, readdirSync, rmSync, appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSettings } from '../plugin/src/settings.js';
import { videoKey, findConnections, topicWords, readRecords, appendRecord } from '../plugin/src/records.js';
import { realpathSync } from 'node:fs';
import { tmp as rawTmp } from './helpers.js';
const tmp = () => realpathSync(rawTmp());

const cfg = (dir, o) => { const p = join(dir, 'c.json'); writeFileSync(p, JSON.stringify(o)); return p; };
const setup = () => { const d = tmp(); return { d, s: loadSettings(cfg(d, { records: { folder: join(d, 'rec') } })) }; };
const rec = (o) => ({ url: 'https://youtu.be/x', id: String(o?.url ?? 'x'), verdict: 'keep', extractor: 'youtube', uploader: 'A', at: '2026-01-01T00:00:00Z', topic_words: [], ...o });

test('defaults when no config', () => {
  const s = loadSettings(join(tmp(), 'none.json'));
  assert.deepEqual(s.research.models, ['haiku', 'sonnet']);
  assert.equal(s.look_deeper.when, 'unsure');
  assert.equal(s.records.folder, './apanih-records');
  assert.equal(s.keep.folder, './apanih-ideas');
});
test('bad types rejected, unknown keys warned', () => {
  const d = tmp();
  for (const o of [{ research: { models: 'haiku' } }, { research: { models: [] } }, { look_deeper: { when: 'maybe' } }, { records: { folder: 5 } }, { keep: 'x' }, []])
    assert.throws(() => loadSettings(cfg(d, o)), undefined, JSON.stringify(o));
  assert.deepEqual(loadSettings(cfg(d, { foo: 1, records: { x: 1 } })).warnings, ['foo', 'records.x']);
});
test('a tools key is rejected', () => {
  const d = tmp();
  assert.throws(() => loadSettings(cfg(d, { research: { tools: ['bash'] } })), /fixed in code/);
  assert.throws(() => loadSettings(cfg(d, { tools: [] })), /fixed in code/);
});
test('append and read round trip, 0600 / 0700', () => {
  const { d, s } = setup();
  appendRecord(s, rec({ title: 'T', topic_words: ['Agents'] }));
  assert.equal(statSync(join(d, 'rec', 'log.jsonl')).mode & 0o777, 0o600);
  assert.equal(statSync(join(d, 'rec')).mode & 0o777, 0o700);
  const { records, skipped } = readRecords(s);
  assert.equal(skipped, 0);
  assert.equal(records[0].title, 'T');
  assert.deepEqual(records[0].topic_words, ['agents']);
  assert.throws(() => appendRecord(s, { url: 'u' }), /verdict is required/);
  assert.equal(appendRecord(s, rec({ title: 'x'.repeat(900) })).title.length, 500);
});
test('a bad line is skipped and counted', () => {
  const { d, s } = setup();
  appendRecord(s, rec());
  appendFileSync(join(d, 'rec', 'log.jsonl'), 'not json\n{"a":1}\n');
  const r = readRecords(s);
  assert.equal(r.records.length, 1);
  assert.equal(r.skipped, 2);
});
test('follow-up by same uploader, newest first', () => {
  const old = rec({ url: 'https://a/1', uploader: 'WPU', at: '2026-01-01T00:00:00Z' });
  const nw = rec({ url: 'https://a/2', uploader: 'wpu', at: '2026-03-01T00:00:00Z' });
  const other = rec({ url: 'https://a/3', uploader: 'Other', extractor: 'tiktok' });
  const c = findConnections([old, nw, other], rec({ url: 'https://a/9', uploader: 'WPU' }));
  assert.deepEqual(c.follow_up.map((x) => x.url), ['https://a/2', 'https://a/1']);
  assert.equal(c.follow_up[0].at, '2026-03-01T00:00:00Z');
  assert.equal(c.related.length, 0);
});
test('related by overlapping topic words, English and Indonesian', () => {
  const en = topicWords('Building autonomous coding agents with memory and agents tools');
  const en2 = topicWords('How coding agents use memory tools');
  const id = topicWords('Cara membuat kopi susu enak untuk jualan kopi susu rumahan');
  const id2 = topicWords('Resep kopi susu rumahan yang enak dan murah');
  const run = (a, b) => findConnections([rec({ url: 'https://b/1', uploader: 'B', topic_words: b })], rec({ uploader: 'A', topic_words: a })).related;
  assert.equal(run(en, en2).length, 1);
  assert.equal(run(id, id2).length, 1);
  assert.equal(run(en, id).length, 0);
  assert.equal(run(en, en2)[0].url, 'https://b/1');
});
test('topicWords drops stopwords and short words', () => {
  assert.deepEqual(topicWords('yang dan the cat kopi kopi susu'), ['kopi', 'susu']);
});
test('pattern only at 3 or more, with the earliest date', () => {
  const mk = (i, at) => rec({ url: `https://p/${i}`, uploader: `U${i}`, at, topic_words: ['agents', 'memory', 'extra' + i] });
  const cur = rec({ url: 'https://p/0', uploader: 'Z', topic_words: ['agents', 'memory'] });
  assert.equal(findConnections([mk(1, '2026-02-01T00:00:00Z'), mk(2, '2026-03-01T00:00:00Z')], cur).pattern, null);
  const p = findConnections([mk(1, '2026-02-01T00:00:00Z'), mk(2, '2026-01-05T00:00:00Z'), mk(3, '2026-03-01T00:00:00Z')], cur).pattern;
  assert.equal(p.count, 3);
  assert.equal(p.since, '2026-01-05T00:00:00Z');
  assert.deepEqual(p.words.sort(), ['agents', 'memory']);
});
test('a symlinked records folder is refused; nothing lands elsewhere', () => {
  const d = tmp(); const target = join(d, 'target'); mkdirSync(target);
  symlinkSync(target, join(d, 'link'));
  const s = loadSettings(cfg(d, { records: { folder: join(d, 'link') } }));
  assert.throws(() => appendRecord(s, rec()), /symlink/);
  assert.deepEqual(readdirSync(target), []);
});

test('review fixes: symlinked parent refused, symlinked log refused, stopwords/dupes/invalid rows', async () => {
  const { mkdtempSync, symlinkSync, mkdirSync, writeFileSync, realpathSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'apanih-r-')));
  mkdirSync(join(base, 'real')); symlinkSync(join(base, 'real'), join(base, 'link'));
  const s = { records: { folder: join(base, 'link', 'sub') } };
  assert.throws(() => appendRecord(s, rec({})), /symlink/);
  assert.throws(() => readRecords(s), /symlink/);
  mkdirSync(join(base, 'ok')); writeFileSync(join(base, 'outside.jsonl'), '{}\n'); symlinkSync(join(base, 'outside.jsonl'), join(base, 'ok', 'log.jsonl'));
  assert.throws(() => readRecords({ records: { folder: join(base, 'ok') } }));
  const recs = [1, 2, 3].map((i) => rec({ url: `https://x/${i}`, uploader: `u${i}`, topic_words: ['with', 'with', 'sambal'] }));
  assert.equal(findConnections(recs, rec({ url: 'https://x/9', uploader: 'z', topic_words: ['with', 'sambal'] })).pattern, null);
  const folder = join(base, 'rec'); mkdirSync(folder);
  writeFileSync(join(folder, 'log.jsonl'), JSON.stringify({ url: 'u', at: 'nope', topic_words: [] }) + '\n' + JSON.stringify({ url: 'u', at: '2026-01-01', topic_words: [5] }) + '\n');
  assert.deepEqual(readRecords({ records: { folder } }), { records: [], skipped: 2 });
});

test('round 2: same video by id or YouTube URL form is not its own connection; short explicit words; newline repair; row validation; pattern records', () => {
  assert.equal(findConnections([rec({ url: 'https://other/1', id: 'abc123', extractor: 'youtube' })], rec({ url: 'https://x/2', id: 'abc123', extractor: 'YouTube', uploader: 'A' })).follow_up.length, 0);
  const mk = (i) => rec({ url: `https://q/${i}`, uploader: `U${i}`, at: `2026-0${i}-01T00:00:00Z`, topic_words: ['api', 'agent', 'x' + i] });
  const p = findConnections([mk(1), mk(2), mk(3)], rec({ url: 'https://q/0', uploader: 'Z', topic_words: ['api', 'agent'] })).pattern;
  assert.equal(p.count, 3);
  assert.deepEqual(p.records.map((r) => r.url), ['https://q/1', 'https://q/2', 'https://q/3']);
  const { d, s } = setup();
  appendRecord(s, rec());
  const f = join(d, 'rec', 'log.jsonl');
  writeFileSync(f, readFileSync(f, 'utf8').trimEnd());
  appendRecord(s, rec({ url: 'https://n/2' }));
  assert.deepEqual([readRecords(s).records.length, readRecords(s).skipped], [2, 0]);
  appendFileSync(f, JSON.stringify({ url: 'u', at: '2026-01-01' }) + '\n');
  assert.deepEqual([readRecords(s).records.length, readRecords(s).skipped], [2, 1]);
});
test('round 2: a records folder that is itself a symlink is refused, even under a top-level link', () => {
  const d = tmp(); mkdirSync(join(d, 't')); symlinkSync(join(d, 't'), join(d, 'l'));
  assert.throws(() => readRecords({ records: { folder: join(d, 'l') } }), /symlink/);
  assert.throws(() => appendRecord({ records: { folder: join(d, 'l') } }, rec()), /symlink/);
});
test('round 3: identity is (extractor, id) only; no id means not linkable', () => {
  const a = rec({ url: 'https://x/1', id: 'AbC', extractor: 'Instagram', uploader: 'U', topic_words: ['garden', 'soil'] });
  assert.equal(findConnections([{ ...a, extractor: 'instagram' }], a).follow_up.length, 0);
  assert.equal(findConnections([{ ...a, id: 'abc' }], a).follow_up.length, 1);
  const noId = { ...a, id: null };
  assert.equal(findConnections([a], noId).not_linkable, true);
  assert.equal(findConnections([noId, noId, noId], a).pattern, null);
  assert.equal(findConnections([noId], a).follow_up.length, 0);
});
test('round 3: the CLI reads only a manifest.json', () => {
  const { d, s } = setup();
  appendRecord(s, rec({ url: 'https://y/old', id: 'old', uploader: 'WPU' }));
  writeFileSync(join(d, 'c.json'), JSON.stringify({ records: { folder: join(d, 'rec') } }));
  const run = (o) => { const f = join(d, 'manifest.json'); writeFileSync(f, JSON.stringify(o));
    return JSON.parse(execFileSync('node', [join(process.cwd(), 'plugin/src/records-cli.js'), 'connections', f], { cwd: d, env: { ...process.env, APANIH_CONFIG: join(d, 'c.json') } }).toString()); };
  assert.equal(run({ meta: { extractor: 'Youtube', id: 'new', uploader: 'wpu', title: 'Hi' } }).follow_up.length, 1);
  assert.match(run({ meta: { extractor: 'Youtube', uploader: 'wpu' } }).note, /not linkable/);
  assert.throws(() => run({ url: 'x' }));
});
test('round 3: a refused folder creates nothing', () => {
  const d = tmp(); mkdirSync(join(d, 't')); symlinkSync(join(d, 't'), join(d, 'l'));
  assert.throws(() => appendRecord({ records: { folder: join(d, 'l', 'a', 'b') } }, rec()), /symlink/);
  assert.deepEqual(readdirSync(join(d, 't')), []);
});
test('round 4: youtube and youtubetab are different keys; unlinkable stored rows are reported apart from bad lines', () => {
  const a = rec({ id: 'same', extractor: 'YoutubeTab', uploader: 'U' });
  assert.notEqual(videoKey({ ...a, extractor: 'Youtube' }), videoKey(a));
  const c = findConnections([{ ...a, id: null }, { ...a, extractor: null }], rec({ id: 'z', extractor: 'youtube', uploader: 'U' }));
  assert.equal(c.unlinkable_records, 2);
  assert.equal(c.follow_up.length, 0);
});
test('round 4: cwd is restored after open, also when refused', () => {
  const d = tmp(); const before = process.cwd(); mkdirSync(join(d, 't')); symlinkSync(join(d, 't'), join(d, 'l'));
  assert.throws(() => appendRecord({ records: { folder: join(d, 'l') } }, rec()), /symlink/);
  assert.equal(process.cwd(), before);
});

test('an existing loose log is tightened to owner-only before a record is written (hand fix 30 Nov)', async () => {
  const { chmodSync } = await import('node:fs');
  const d = tmp();
  const s = { records: { folder: d } };
  appendRecord(s, rec({ title: 'first' }));
  chmodSync(join(d, 'log.jsonl'), 0o644);
  appendRecord(s, rec({ title: 'second' }));
  assert.equal(statSync(join(d, 'log.jsonl')).mode & 0o777, 0o600);
});

test('a hard-linked log is refused and the other file is left untouched (security review 30 Nov)', async () => {
  const { linkSync, chmodSync } = await import('node:fs');
  const d = tmp();
  const s = { records: { folder: join(d, 'rec') } };
  appendRecord(s, rec({ title: 'first' }));
  const victim = join(d, 'victim.txt');
  writeFileSync(victim, 'mine\n'); chmodSync(victim, 0o644);
  rmSync(join(d, 'rec', 'log.jsonl'));
  linkSync(victim, join(d, 'rec', 'log.jsonl'));
  assert.throws(() => appendRecord(s, rec({ title: 'second' })), /single-link/);
  assert.equal(readFileSync(victim, 'utf8'), 'mine\n');
  assert.equal(statSync(victim).mode & 0o777, 0o644);
});

test('a records folder writable by others is refused', async () => {
  const { chmodSync } = await import('node:fs');
  const d = tmp();
  mkdirSync(join(d, 'open'), { mode: 0o700 }); chmodSync(join(d, 'open'), 0o777);
  assert.throws(() => appendRecord({ records: { folder: join(d, 'open') } }, rec({ title: 'x' })), /writable by others/);
});

test('related: same-subject video with hyphenated stored words is found (real pair)', () => {
  const fx = (f) => JSON.parse(readFileSync(new URL(`./fixtures/debug-related/${f}`, import.meta.url), 'utf8'));
  const earlier = fx('earlier-record.json'), m = fx('current-manifest.json').meta;
  const cur = { url: m.url, id: m.id, extractor: m.extractor, uploader: m.uploader, topic_words: topicWords([m.title, m.description].join(' ')) };
  const { related } = findConnections([earlier], cur);
  assert.equal(related.length, 1);
  assert.equal(related[0].url, earlier.url);
  assert.equal(related[0].at, '2026-11-23');
  assert.equal(related[0].title, earlier.title);
  assert.equal(related[0].uploader, 'artyomita');
});
test('related: one shared generic word is not enough; unrelated stays empty; follow_up with empty topics kept', () => {
  const one = findConnections([rec({ url: 'https://b/1', id: 'b1', uploader: 'B', topic_words: ['laptop'] })], rec({ url: 'https://a/1', id: 'a1', uploader: 'A', topic_words: ['laptop'] }));
  assert.deepEqual(one.related, []);
  const none = findConnections([rec({ url: 'https://b/2', id: 'b2', uploader: 'B', topic_words: ['sambal', 'cooking'] })], rec({ url: 'https://a/2', id: 'a2', uploader: 'A', topic_words: ['kernel', 'driver'] }));
  assert.deepEqual(none.related, []);
  assert.deepEqual(none.follow_up, []);
  const same = findConnections([rec({ url: 'https://a/3', id: 'a3', uploader: 'A', topic_words: [] })], rec({ url: 'https://a/4', id: 'a4', uploader: 'A', topic_words: [] }));
  assert.equal(same.follow_up.length, 1);
});
