// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// The video record: one plain log file, so the next video can be linked to earlier ones.
import { mkdirSync, writeSync, lstatSync, fstatSync, openSync, closeSync, constants, readSync, fchmodSync, readFileSync } from 'node:fs';
import { sep, join, resolve } from 'node:path';

const MAX_LIST = 5;
const MAX_STR = 500;
export const RELATED_THRESHOLD = 0.2; // Jaccard overlap of topic words

const STOP = new Set(('the and for are but not you all can had her was one our out has have this that with from they will what when your said '
  + 'each which their there about would these other into more some than then them could been were just like very also only over such how why who '
  + 'yang dan di ke dari ini itu untuk dengan pada adalah dalam tidak akan atau juga bisa saya kamu kita mereka sudah belum karena sebagai lebih '
  + 'seperti oleh para ada jadi kalau saat hanya sangat banyak semua setiap dapat harus masih lagi nih deh sih aja banget gimana kenapa').split(' '));

export function topicWords(text) {
  const freq = new Map();
  for (const w of String(text ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    if (w.length >= 4 && !STOP.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  return [...freq].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 12).map(([w]) => w);
}

// Opens log.jsonl inside the records folder without ever resolving the path twice.
// We step down from "/" one component at a time: each step is checked (no symlink), created if allowed, and entered
// with chdir, then process.cwd() must equal the expected real path. Every later create/open is relative to that
// verified directory, so a parent swapped for a symlink cannot make us create or open anything outside the folder.
function openLog(settings, flags, create, mode) {
  const dir = resolve(settings?.records?.folder ?? './apanih-records');
  const home = process.cwd();
  try {
    process.chdir(sep);
    let cur = sep;
    for (const name of dir.split(sep).filter(Boolean)) {
      cur = join(cur, name);
      let st = null;
      try { st = lstatSync(name); } catch (e) { if (e.code !== 'ENOENT') throw e; }
      if (st?.isSymbolicLink()) throw new Error('records folder path contains a symlink; refused');
      if (!st) {
        if (!create) throw Object.assign(new Error('records folder does not exist'), { code: 'ENOENT' });
        mkdirSync(name, { mode: 0o700 });
      }
      process.chdir(name);
      if (process.cwd() !== cur) throw new Error('records folder changed while opening; refused');
    }
    // The records folder itself must be yours and closed to others, or someone else could plant entries in it.
    const ds = lstatSync('.');
    if (typeof process.getuid === 'function' && ds.uid !== process.getuid()) throw new Error('records folder is not owned by you; refused');
    if (ds.mode & 0o022) throw new Error('records folder is writable by others; refused');
    const fd = openSync('log.jsonl', flags | constants.O_NOFOLLOW, mode);
    try {
      const a = fstatSync(fd), b = lstatSync('log.jsonl');
      if (a.ino !== b.ino || a.dev !== b.dev) throw new Error('records file changed while opening; refused');
      // An existing log keeps whatever mode it had (0600 applies only on creation). The log must be ours, and is
      // tightened to owner-only before any record is written, so new records never land in a file others can read.
      // A hard link would make "log.jsonl" another file of yours (appended to, and its mode changed): only a plain
      // file with exactly one link is the log.
      if (!a.isFile() || a.nlink !== 1) throw new Error('records file is not a plain single-link file; refused');
      if (typeof process.getuid === 'function' && a.uid !== process.getuid()) throw new Error('records file is not owned by you; refused');
      if (a.mode & 0o077) fchmodSync(fd, 0o600);
    } catch (e) { closeSync(fd); throw e; }
    return fd;
  } finally { process.chdir(home); }
}

const str = (v, name, required) => {
  if (v == null || v === '') { if (required) throw new Error(`record: ${name} is required`); return null; }
  if (typeof v !== 'string') throw new Error(`record: ${name} must be text`);
  return v.slice(0, MAX_STR);
};

// One validation for writing and reading: throws on a bad row.
function validate(entry) {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('record must be an object');
  const at = str(entry.at, 'at', true);
  if (Number.isNaN(Date.parse(at))) throw new Error('record: at is not a date');
  const words = entry.topic_words ?? [];
  if (!Array.isArray(words) || !words.every((w) => typeof w === 'string')) throw new Error('record: topic_words must be a list of text');
  return { at, url: str(entry.url, 'url', true), id: str(entry.id, 'id'), extractor: str(entry.extractor, 'extractor'),
    uploader: str(entry.uploader, 'uploader'), title: str(entry.title, 'title'),
    topic_words: words.slice(0, 12).map((w) => w.toLowerCase().slice(0, 40)), verdict: str(entry.verdict, 'verdict', true),
    verdict_reason: str(entry.verdict_reason, 'verdict_reason'), pack: str(entry.pack, 'pack'),
    potential: str(entry.potential, 'potential'), revisit_when: str(entry.revisit_when, 'revisit_when') };
}

export function appendRecord(settings, entry) {
  const rec = validate(entry !== null && typeof entry === 'object' && !Array.isArray(entry) ? { ...entry, at: entry.at ?? new Date().toISOString() } : entry);
  const fd = openLog(settings, constants.O_RDWR | constants.O_APPEND | constants.O_CREAT, true, 0o600);
  try {
    const size = fstatSync(fd).size;
    let lead = '';
    if (size > 0) { const b = Buffer.alloc(1); readSync(fd, b, 0, 1, size - 1); if (b[0] !== 10) lead = '\n'; }
    writeSync(fd, lead + JSON.stringify(rec) + '\n');
  } finally { closeSync(fd); }
  return rec;
}

export function readRecords(settings) {
  let text;
  try {
    const fd = openLog(settings, constants.O_RDONLY, false);
    try { text = readFileSync(fd, 'utf8'); } finally { closeSync(fd); }
  } catch (e) {
    if (e.code === 'ENOENT') return { records: [], skipped: 0 };
    throw e;
  }
  const records = [];
  let skipped = 0;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { records.push(validate(JSON.parse(line))); } catch { skipped++; }
  }
  return { records, skipped };
}

// Explicit topic words keep short words; only stopwords are dropped (the 4-letter minimum is for topicWords() extraction).
const cleanWords = (a) => [...new Set((Array.isArray(a) ? a : []).map((w) => low(w)).filter((w) => w && !STOP.has(w)))];
// Used only for 'related' scoring: split hyphenated/underscored tokens so 'thinking-machines' matches 'thinking' + 'machines'.
const relatedWords = (a) => cleanWords((Array.isArray(a) ? a : []).flatMap((w) => low(w).split(/[-_]+/)));
const RELATED_MIN_SHARED = 2;
const low = (s) => String(s ?? '').trim().toLowerCase();
const jaccard = (a, b) => { const A = new Set(a), B = new Set(b); let n = 0; for (const x of A) if (B.has(x)) n++; const u = A.size + B.size - n; return u ? n / u : 0; };
const cite = (r) => ({ url: r.url, at: r.at, title: r.title ?? null, uploader: r.uploader ?? null });
const newest = (a, b) => Date.parse(b.at) - Date.parse(a.at);

// A video's identity is only (extractor, id) as Apanih's manifest records them; without both it is "not linkable".
export function videoKey(r) {
  const ex = low(r?.extractor), id = String(r?.id ?? '').trim();
  return ex && id ? `${ex}:${id}` : null;
}

export function findConnections(records, current) {
  const words = cleanWords(current.topic_words);
  const myRelated = relatedWords(current.topic_words);
  const key = videoKey(current);
  const unlinkable_records = records.filter((r) => !videoKey(r)).length; // stored rows with no extractor/id
  if (!key) return { follow_up: [], related: [], pattern: null, not_linkable: true, unlinkable_records };
  const earlier = records.filter((r) => videoKey(r) && videoKey(r) !== key);
  const sameCreator = (r) => low(r.extractor) === low(current.extractor) && low(current.uploader) !== '' && low(r.uploader) === low(current.uploader);
  const follow_up = earlier.filter(sameCreator).sort(newest).slice(0, MAX_LIST).map(cite);
  const related = earlier.filter((r) => !sameCreator(r) && low(current.uploader) && low(r.uploader) && low(r.uploader) !== low(current.uploader))
    .map((r) => { const theirs = relatedWords(r.topic_words); const shared = theirs.filter((w) => myRelated.includes(w)).length; return { r, shared, score: jaccard(myRelated, theirs) }; })
    .filter((x) => x.shared >= RELATED_MIN_SHARED && x.score >= RELATED_THRESHOLD)
    .sort((a, b) => b.score - a.score || newest(a.r, b.r)).slice(0, MAX_LIST).map((x) => ({ ...cite(x.r), overlap: Number(x.score.toFixed(2)) }));
  const mine = new Set(words);
  const similar = earlier.filter((r) => cleanWords(r.topic_words).filter((w) => mine.has(w)).length >= 2);
  let pattern = null;
  if (similar.length >= 3) {
    const shared = new Set(); for (const r of similar) for (const w of cleanWords(r.topic_words)) if (mine.has(w)) shared.add(w);
    const oldestFirst = [...similar].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    pattern = { count: similar.length, since: oldestFirst[0].at, words: [...shared], records: oldestFirst.map(cite) };
  }
  return { follow_up, related, pattern, unlinkable_records };
}
