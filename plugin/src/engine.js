// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exec } from './exec.js';

export const ENGINE_VERSION = '0.12.0';

export function engineArgs(url, dir, { language, ocrLanguage } = {}) {
  const args = ['-y', `mcp-video-analyzer@${ENGINE_VERSION}`, 'analyze', url, '--out', join(dir, 'frames')];
  if (language) args.push('--language', language);
  if (ocrLanguage) args.push('--ocr-language', ocrLanguage);
  return args;
}

// Runs the pinned engine (it does its own downloading). dir must already exist.
// WHISPER_LANGUAGE is how the engine's yt-dlp adapter picks caption languages; --language only affects Whisper.
// Writes analyzer.json and engine.log in dir. Returns the parsed bundle.
export async function runEngine(url, dir, { language, ocrLanguage, timeoutMs = 300_000 } = {}) {
  const bin = process.env.APANIH_NPX || 'npx';
  const r = await exec(bin, engineArgs(url, dir, { language, ocrLanguage }), { timeoutMs, env: language ? { ...process.env, WHISPER_LANGUAGE: language } : undefined });
  await writeFile(join(dir, 'engine.log'), r.stderr, { flag: 'wx', mode: 0o600 });
  if (r.timedOut) throw new Error(`engine timed out after ${Math.round(timeoutMs / 1000)} s`);
  if (r.code !== 0) throw new Error(`engine failed (exit ${r.code}); see engine.log`);
  await writeFile(join(dir, 'analyzer.json'), r.stdout, { flag: 'wx', mode: 0o600 });
  try {
    return JSON.parse(r.stdout);
  } catch {
    throw new Error('engine output was not valid JSON; see analyzer.json');
  }
}
