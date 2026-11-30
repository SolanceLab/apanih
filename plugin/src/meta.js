// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { exec } from './exec.js';

const TESS = { id: 'ind', en: 'eng', pt: 'por', es: 'spa', fr: 'fra', de: 'deu', ja: 'jpn', ko: 'kor',
  zh: 'chi_sim', ar: 'ara', hi: 'hin', ms: 'msa', tl: 'tgl', vi: 'vie', th: 'tha' };

// "en-US" -> {language:"en", ocrLanguage:"eng"}; unknown or missing -> nulls (engine defaults).
export function languageFlags(code) {
  const base = typeof code === 'string' ? code.trim().toLowerCase().split(/[-_]/)[0] : '';
  const tess = Object.hasOwn(TESS, base) ? TESS[base] : null;
  if (!tess) return { language: null, ocrLanguage: null };
  return { language: base, ocrLanguage: tess === 'eng' ? 'eng' : `${tess}+eng` };
}

// Drops playlist parameters from YouTube links so one video is always selected.
export function stripPlaylist(raw) {
  try {
    const u = new URL(raw);
    if (/(^|\.)youtube\.com$/i.test(u.hostname)) for (const k of ['list', 'index', 'start_radio']) u.searchParams.delete(k);
    return u.href;
  } catch { return raw; }
}

export async function getMeta(url, { timeoutMs = 60_000 } = {}) {
  const bin = process.env.APANIH_YTDLP || 'yt-dlp';
  const args = ['--ignore-config', '--skip-download', '--no-warnings', '--no-playlist', '--dump-single-json'];
  const r = await exec(bin, [...args, '--', url], { timeoutMs });
  if (r.timedOut) throw new Error('yt-dlp timed out');
  if (r.code !== 0) throw new Error(`yt-dlp could not read this link (exit ${r.code})`);
  let j;
  try { j = JSON.parse(r.stdout); } catch { throw new Error('yt-dlp output was not valid JSON'); }
  return {
    id: j.id == null ? null : String(j.id),
    extractor: j.extractor_key ?? j.extractor ?? null,
    url: j.webpage_url ?? null,
    title: j.title ?? null,
    description: typeof j.description === 'string' ? j.description.slice(0, 1000) : null,
    uploader: j.uploader ?? null,
    duration: j.duration ?? null,
    language: languageFlags(j.language).language,
    comment_count: j.comment_count ?? null,
  };
}
