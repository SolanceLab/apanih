// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { test } from 'node:test';
import assert from 'node:assert';
import { judgeTranscript } from '../plugin/src/junk.js';
import { REAL } from './junk-fixtures.js';

test('real no-speech clip (keyboard ASMR, "i" x14) is junk', () => {
  const r = judgeTranscript(REAL['v4-no-speech']);
  assert.equal(r.verdict, 'junk');
  assert.ok(r.reasons.length);
});

test('D: real speech clips are not flagged', () => {
  for (const k of ['v1-tiktok-cicd', 'v2-yt-short-en', 'v3-ig-reel', 'v5-indonesian']) {
    const r = judgeTranscript(REAL[k]);
    assert.equal(r.verdict, 'speech', `${k}: ${r.reasons.join('; ')}`);
  }
});

test('repeated phrase is junk, reason names the rule', () => {
  const r = judgeTranscript('a little bit of '.repeat(40));
  assert.equal(r.verdict, 'junk');
  assert.ok(r.reasons.some((x) => /repeats/.test(x)));
});

test('empty is no-speech', () => {
  for (const e of [[], '', '   ', null, undefined, [{ text: ' ' }]]) assert.equal(judgeTranscript(e).verdict, 'no-speech');
});

test('normal English and Indonesian paragraphs are speech', () => {
  assert.equal(judgeTranscript('The quick brown fox jumps over the lazy dog while the farmer watches from the porch. Later he walks to the market, buys bread and cheese, and returns home before the rain starts to fall on the fields.').verdict, 'speech');
  assert.equal(judgeTranscript('Kemarin saya pergi ke pasar untuk membeli sayur dan buah. Harganya cukup murah, jadi saya membeli lebih banyak dari biasanya. Setelah itu saya pulang dan memasak makan malam untuk keluarga.').verdict, 'speech');
});

test('short genuine clip is speech', () => {
  assert.equal(judgeTranscript('thanks for watching').verdict, 'speech');
  assert.equal(judgeTranscript([{ time: '0:00', text: 'thanks for watching' }]).verdict, 'speech');
});

test('many 1-2 character segments are junk', () => {
  assert.equal(judgeTranscript(['i', 'uh', 'a', 'i', 'uh', 'i'].map((text) => ({ text }))).verdict, 'junk');
});

test('low distinct-word ratio is junk', () => {
  const t = Array.from({ length: 30 }, (_, i) => ['alpha', 'beta', 'gamma'][i % 3] + (i % 2 ? '' : '')).join(' ');
  assert.equal(judgeTranscript(t).verdict, 'junk');
});

test('a repeat that overlaps an earlier run is still counted (hand fix 30 Nov)', () => {
  const r = judgeTranscript('a a ' + 'a little bit of '.repeat(3));
  assert.equal(r.verdict, 'junk');
  assert.ok(r.stats.repeat_cover >= 0.6, String(r.stats.repeat_cover));
});

test('two runs of the same phrase at different offsets both count', () => {
  const r = judgeTranscript('a b a b a b b a b a b a b');
  assert.equal(r.verdict, 'junk');
  assert.ok(r.stats.repeat_cover >= 0.9, String(r.stats.repeat_cover));
});

test('a long repetitive transcript: repeat rule fires, scan capped at 5000 words, fast', () => {
  const t0 = Date.now();
  const r = judgeTranscript('x y '.repeat(5000)); // 10000 words; coverage is measured on the first 5000
  assert.ok(Date.now() - t0 < 3000, 'took ' + (Date.now() - t0) + ' ms');
  assert.equal(r.stats.repeat_cover, 1);
  assert.ok(r.reasons.some((x) => x.includes('repeats back-to-back')));
});
