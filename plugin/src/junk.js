// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Junk guard: Whisper invents words on audio with no speech (music, keyboard sounds). 0 AI tokens.
import { deflateSync } from 'node:zlib';

// Few distinct words over many words ("i i i i ..."): unique/total below this, with at least MIN_WORDS_RATIO words.
const MIN_WORDS_RATIO = 20;
const MAX_DISTINCT_RATIO = 0.2;
// One short phrase (1-4 words) repeated back-to-back at least MIN_REPEATS times covers this share of the words.
const MIN_WORDS_REPEAT = 8;
const MIN_REPEAT_COVER = 0.6;
const MIN_REPEATS = 3;
const MAX_GRAM = 4;
// Most segments are 1-2 characters ("i", "uh"): share above this, with at least MIN_SEGMENTS segments.
const MIN_SEGMENTS = 5;
const MIN_SHORT_SHARE = 0.5;
const MAX_SHORT_SEGMENT = 2;
// Text that deflates to under this share of its size is mostly repetition; only judged above MIN_CHARS_ZLIB characters.
const MIN_CHARS_ZLIB = 200;
const MIN_COMPRESSION = 0.15;

const words = (s) => s.toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean);

// Highest share of words covered by back-to-back repeats of ONE 1-4 word phrase (phrases are not added together).
// Every start position is tried for every phrase length, and each phrase keeps its own set of covered word
// positions, so a run that overlaps another phrase's run is still counted in full (no greedy skipping).
const SCAN_WORDS = 5000; // long transcripts: judge the first 5000 words (repetition junk shows early)
function repeatCover(all) {
  const w = all.slice(0, SCAN_WORDS);
  const covered = new Map(); // phrase -> Set of word positions inside its back-to-back runs
  for (let n = 1; n <= MAX_GRAM; n++) {
    const same = (a, b) => { for (let j = 0; j < n; j++) if (w[a + j] !== w[b + j]) return false; return true; };
    for (let i = 0; i + n <= w.length; i++) {
      // A start whose previous n words are the same phrase is the tail of a run already counted from its real start.
      if (i >= n && same(i - n, i)) continue;
      let k = 1;
      while (i + (k + 1) * n <= w.length && same(i + k * n, i)) k++;
      if (k < MIN_REPEATS) continue;
      const phrase = w.slice(i, i + n).join(' ');
      if (!covered.has(phrase)) covered.set(phrase, new Set());
      const s = covered.get(phrase);
      for (let p = i; p < i + k * n; p++) s.add(p);
    }
  }
  let best = 0;
  for (const s of covered.values()) best = Math.max(best, s.size);
  return w.length ? best / w.length : 0;
}

export function judgeTranscript(segments) {
  const texts = (typeof segments === 'string' ? [segments] : Array.isArray(segments) ? segments.map((s) => (typeof s === 'string' ? s : s?.text)) : [])
    .filter((t) => typeof t === 'string').map((t) => t.trim()).filter(Boolean);
  const text = texts.join(' ');
  const w = words(text);
  if (!w.length) return { verdict: 'no-speech', reasons: ['transcript is empty'], stats: { segments: 0, words: 0 } };

  const unique = new Set(w).size;
  const short = texts.filter((t) => t.replace(/[^\p{L}\p{N}]/gu, '').length <= MAX_SHORT_SEGMENT).length;
  const stats = {
    segments: texts.length, words: w.length, unique,
    distinct_ratio: +(unique / w.length).toFixed(3),
    repeat_cover: +repeatCover(w).toFixed(3),
    short_share: +(short / texts.length).toFixed(3),
    compression: text.length > MIN_CHARS_ZLIB ? +(deflateSync(text).length / Buffer.byteLength(text)).toFixed(3) : null,
  };
  const reasons = [];
  if (w.length >= MIN_WORDS_RATIO && stats.distinct_ratio < MAX_DISTINCT_RATIO) reasons.push(`distinct-word ratio ${stats.distinct_ratio} is very low`);
  if (w.length >= MIN_WORDS_REPEAT && stats.repeat_cover >= MIN_REPEAT_COVER) reasons.push(`a short phrase repeats back-to-back over ${Math.round(stats.repeat_cover * 100)}% of the words`);
  if (texts.length >= MIN_SEGMENTS && stats.short_share > MIN_SHORT_SHARE) reasons.push(`${Math.round(stats.short_share * 100)}% of segments are 1-2 characters`);
  if (stats.compression !== null && stats.compression < MIN_COMPRESSION) reasons.push(`text compresses to ${stats.compression} of its size (repetition)`);
  return { verdict: reasons.length ? 'junk' : 'speech', reasons, stats };
}
