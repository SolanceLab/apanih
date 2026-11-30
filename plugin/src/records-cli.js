#!/usr/bin/env node
// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// node plugin/src/records-cli.js connections <manifest.json> | append <entry.json>
import { readFileSync } from 'node:fs';
import { loadSettings } from './settings.js';
import { findConnections, topicWords, readRecords, appendRecord } from './records.js';

const [cmd, file] = process.argv.slice(2);
try {
  if (!file || !['connections', 'append'].includes(cmd)) throw new Error('usage: records-cli.js connections <manifest.json> | append <entry.json>');
  const settings = loadSettings();
  if (cmd === 'append') console.log(JSON.stringify(appendRecord(settings, JSON.parse(readFileSync(file, 'utf8')))));
  else {
    // Input: the manifest.json that run.js writes (meta.extractor, meta.id, meta.uploader, meta.title, meta.description).
    const m = JSON.parse(readFileSync(file, 'utf8'))?.meta;
    if (!m || typeof m !== 'object') throw new Error('not an Apanih manifest.json (no meta)');
    const s = (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
    const current = { url: s(m.url), id: s(m.id), extractor: s(m.extractor), uploader: s(m.uploader),
      topic_words: topicWords([m.title, m.description].filter((x) => typeof x === 'string').join(' ')) };
    const { records, skipped } = readRecords(settings);
    const out = { ...findConnections(records, current), skipped_lines: skipped };
    if (out.unlinkable_records) out.unlinkable_note = `${out.unlinkable_records} stored record(s) have no extractor and id, so they cannot be linked`;
    if (out.not_linkable) out.note = 'not linkable: this video has no extractor and id in its manifest';
    else if (!current.uploader) out.note = 'no uploader known for this video, so it cannot be matched as a follow-up';
    console.log(JSON.stringify(out, null, 2));
  }
} catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
