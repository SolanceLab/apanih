// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { mkdtempSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

export const tmp = () => mkdtempSync(join(tmpdir(), 'apanih-'));

// Fake binary: logs argv (JSON) to <path>.argv, prints stdout, exits with code.
export function fakeBin(dir, name, { stdout = '', code = 0 } = {}) {
  const p = join(dir, name);
  writeFileSync(p, `#!/usr/bin/env node
require('node:fs').writeFileSync(${JSON.stringify(p + '.argv')}, JSON.stringify(process.argv.slice(2)));
require('node:fs').writeFileSync(${JSON.stringify(p + '.env')}, process.env.WHISPER_LANGUAGE || '');
process.stdout.write(${JSON.stringify(stdout)});
process.stderr.write('fake log');
process.exit(${code});
`);
  chmodSync(p, 0o755);
  return p;
}

export const ytdlpJson = (o = {}) => JSON.stringify({ id: 'w-KK-K1Ieus', webpage_url: 'https://www.youtube.com/watch?v=w-KK-K1Ieus',
  title: 'Pakai AI Tapi Malah', uploader: 'WPU', duration: 82, language: 'id', comment_count: 2, ...o });

export const bundle = (o = {}) => ({ metadata: { platform: 'ytdlp', title: 'Pakai AI  Tapi Malah', duration: 82,
  url: 'https://www.youtube.com/shorts/w-KK-K1Ieus' }, transcript: [{ time: '0:00', text: 'hi', endTime: '0:01' }],
  frames: [], ocrResults: [], warnings: [], ...o });
