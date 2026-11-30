// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Settings: one small file the user edits. Read as data only; nothing in it is ever run.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const DEFAULTS = Object.freeze({
  research: { models: ['haiku', 'sonnet'] },
  look_deeper: { when: 'unsure' },
  records: { folder: './apanih-records' },
  keep: { folder: './apanih-ideas' },
});
const WHEN = ['unsure', 'never', 'always'];
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '' && !v.includes('\0');

export function loadSettings(path) {
  const file = resolve(path ?? process.env.APANIH_CONFIG ?? './apanih.config.json');
  const out = structuredClone(DEFAULTS);
  out.warnings = [];
  let raw;
  try { raw = readFileSync(file, 'utf8'); } catch (e) {
    if (e.code === 'ENOENT') return out;
    throw new Error(`cannot read settings file: ${e.code ?? 'error'}`);
  }
  let cfg;
  try { cfg = JSON.parse(raw); } catch { throw new Error('settings file is not valid JSON'); }
  if (!isObj(cfg)) throw new Error('settings must be a JSON object');
  const known = { research: ['models'], look_deeper: ['when'], records: ['folder'], keep: ['folder'] };
  for (const [k, v] of Object.entries(cfg)) {
    if (!Object.hasOwn(known, k)) { out.warnings.push(k); continue; }
    if (!isObj(v)) throw new Error(`settings: "${k}" must be an object`);
    for (const [k2, v2] of Object.entries(v)) {
      if (k === 'research' && k2 === 'tools') throw new Error('settings: the research worker\'s tools are fixed in code and cannot be set');
      if (!known[k].includes(k2)) { out.warnings.push(`${k}.${k2}`); continue; }
      if (k === 'research') {
        if (!Array.isArray(v2) || v2.length === 0 || v2.length > 5 || !v2.every(nonEmpty)) throw new Error('settings: research.models must be a list of 1-5 model names');
      } else if (k === 'look_deeper') {
        if (!WHEN.includes(v2)) throw new Error(`settings: look_deeper.when must be one of ${WHEN.join(', ')}`);
      } else if (!nonEmpty(v2)) throw new Error(`settings: ${k}.${k2} must be a non-empty text`);
      out[k][k2] = v2;
    }
  }
  if (Object.hasOwn(cfg, 'tools')) throw new Error('settings: "tools" is not a setting; the research worker\'s tools are fixed in code');
  return out;
}
