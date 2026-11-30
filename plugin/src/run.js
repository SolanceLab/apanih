#!/usr/bin/env node
// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { writeFile, realpath, chmod, lstat, mkdir, readdir } from 'node:fs/promises';
import { basename, join, resolve, dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { ENGINE_VERSION, runEngine } from './engine.js';
import { stripPlaylist, getMeta, languageFlags } from './meta.js';
import { checkAccuracy, validateUrl } from './accuracy.js';
import { judgeTranscript } from './junk.js';
import { getComments } from './comments.js';
import { buildBundle } from './bundle.js';

const CLAIM = '.apanih-claim';

// The engine resolves --out by pathname, so every folder on the way to it must be one nobody else can swap out:
// owned by you or root, and not group/world-writable (a sticky bit keeps others from renaming entries they don't own).
async function assertNotReplaceable(parent) {
  const me = typeof process.getuid === 'function' ? process.getuid() : null;
  if (me === null) return;
  for (let d = parent; ; d = dirname(d)) {
    const st = await lstat(d);
    if (st.uid !== me && st.uid !== 0) throw new Error(`output path runs through a folder owned by another user: ${d}`);
    if ((st.mode & 0o022) && !(st.mode & 0o1000)) throw new Error(`output path runs through a folder others can replace entries in: ${d}`);
    if (dirname(d) === d) break;
  }
}

async function main(argv) {
  const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options: { out: { type: 'string' } } });
  const url = positionals[0];
  if (!url || !values.out || positionals.length !== 1) throw new Error('usage: node plugin/src/run.js <url> --out <dir>');
  const v = validateUrl(url);
  if (!v.ok) throw new Error(`bad link: ${v.detail}`);

  const wanted = resolve(values.out);
  await mkdir(dirname(wanted), { recursive: true });
  const parent = await realpath(dirname(wanted));
  await assertNotReplaceable(parent);
  const dir = join(parent, basename(wanted));
  // Claim the folder: create it owner-only; an existing one must be ours, a real folder, not
  // group/world-writable (so nobody else can add entries meanwhile), and EMPTY. Only a folder that passes every
  // check is tightened to 0o700, so a refused run never changes someone's existing folder.
  try { await mkdir(dir, { mode: 0o700 }); } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    const st = await lstat(dir);
    if (!st.isDirectory()) throw new Error(`output path is not a folder: ${dir}`);
    if (typeof process.getuid === 'function' && st.uid !== process.getuid()) throw new Error(`output folder is not owned by you: ${dir}`);
    if (st.mode & 0o022) throw new Error(`output folder is writable by others: ${dir}`);
    if ((await readdir(dir)).length) throw new Error(`output folder is not empty: ${dir}`);
  }
  await chmod(dir, 0o700);
  try { await writeFile(join(dir, CLAIM), `${process.pid}\n`, { flag: 'wx', mode: 0o600 }); } catch { throw new Error(`output folder is not empty: ${dir}`); }
  const started_at = new Date().toISOString();

  const meta = await getMeta(v.href); // the link we validated, as we serialized it, never the raw argument
  const canon = validateUrl(meta.url);
  if (!canon.ok) throw new Error(`resolved link rejected: ${canon.detail}`);
  const { language, ocrLanguage } = languageFlags(meta.language);
  const bundle = await runEngine(stripPlaylist(meta.url), dir, { language, ocrLanguage });
  const accuracy = checkAccuracy({ requestedUrl: url, meta, bundle });
  const transcript_check = judgeTranscript(bundle?.transcript); // junk: the bundle is kept, but the transcript is marked untrusted

  const comments = await getComments(meta.url, meta);
  await writeFile(join(dir, 'comments.json'), JSON.stringify(comments, null, 2), { flag: 'wx', mode: 0o600 });

  const text = buildBundle({ meta, engine: bundle, comments, transcriptCheck: transcript_check, accuracy, dir });
  await writeFile(join(dir, 'bundle.md'), text.markdown, { flag: 'wx', mode: 0o600 });

  const files = (await readdir(dir)).filter((f) => f !== 'manifest.json' && f !== CLAIM).sort();
  const manifest = { requested_url: url, engine_version: ENGINE_VERSION, language, ocr_language: ocrLanguage,
    meta, accuracy, transcript_check, transcript_trusted: transcript_check.verdict !== 'junk',
    comments: { status: comments.status, source: comments.source, count_on_platform: comments.count_on_platform, returned: comments.comments.length }, bundle: 'bundle.md', frames_attached: text.frames_attached, thin: text.thin, files, started_at, finished_at: new Date().toISOString() };
  await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx', mode: 0o600 });
  console.log(JSON.stringify({ ok: accuracy.ok, out: dir, language, label: accuracy.label, failed: accuracy.checks.filter((c) => !c.pass).map((c) => c.name) }));
  return accuracy.ok ? 0 : 2;
}

main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(`apanih: ${e.message}`); process.exitCode = 1; });
