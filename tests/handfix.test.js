// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { test } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateUrl } from '../plugin/src/accuracy.js';
import { tmp } from './helpers.js';

const RUN = fileURLToPath(new URL('../plugin/src/run.js', import.meta.url));

test('a backslash link is refused, and a good link comes back serialized', () => {
  assert.equal(validateUrl('https://www.youtube.com\\@evil.example/shorts/x').ok, false);
  assert.equal(validateUrl('https://www.youtube.com/shorts/a\\b').ok, false);
  const v = validateUrl('https://WWW.YouTube.com/shorts/fwBIZRq-vzY');
  assert.ok(v.ok);
  assert.equal(v.href, 'https://www.youtube.com/shorts/fwBIZRq-vzY');
});

test('a refused run leaves an occupied folder untouched', () => {
  const d = join(tmp(), 'occupied');
  mkdirSync(d);
  chmodSync(d, 0o755);
  writeFileSync(join(d, 'mine.txt'), 'keep');
  const r = spawnSync(process.execPath, [RUN, 'https://www.youtube.com/shorts/fwBIZRq-vzY', '--out', d], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not empty/);
  assert.equal(statSync(d).mode & 0o777, 0o755);
});
