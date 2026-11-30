// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Comments: how a pack catches scams, wrong claims and paid promotion. Commenter names are never kept.
import { exec } from './exec.js';

const APIFY_TIMEOUT_MS = 120_000;
const MAX_TEXT = 500;

const num = (v) => (Number.isFinite(v) ? v : null);
const iso = (s) => { const d = typeof s === 'number' ? new Date(s * 1000) : new Date(s ?? NaN); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };

// Only these fields leave this function: no author name, handle, id or avatar.
function normalise(text, likes, isCreator, replies, at) {
  return { text: String(text ?? '').slice(0, MAX_TEXT), likes: num(likes) ?? 0,
    author_is_creator: typeof isCreator === 'boolean' ? isCreator : null, replies: num(replies), at: iso(at) };
}
const fromYtdlp = (c) => normalise(c?.text, c?.like_count, c?.author_is_uploader, null, c?.timestamp);
const fromApify = (c) => normalise(c?.text, c?.diggCount, c?.authorIsCreator ?? c?.isAuthor, c?.replyCommentTotal, c?.createTimeISO ?? c?.createTime);

async function viaYtdlp(url, extractor, max) {
  const args = ['--ignore-config', '--skip-download', '--no-warnings', '--no-playlist', '--write-comments', '--dump-single-json'];
  if (extractor === 'youtube') args.push('--extractor-args', `youtube:max_comments=${max},all,0,0`);
  const r = await exec(process.env.APANIH_YTDLP || 'yt-dlp', [...args, '--', url], { timeoutMs: 120_000 });
  if (r.timedOut) throw new Error('yt-dlp timed out');
  if (r.code !== 0) throw new Error(`yt-dlp exit ${r.code}`);
  const j = JSON.parse(r.stdout);
  return (Array.isArray(j.comments) ? j.comments : []).slice(0, max).map(fromYtdlp);
}

// The bearer token goes only to Apify, or to a loopback address when a test points APANIH_APIFY_BASE there.
function apifyBase() {
  try {
    const u = new URL(process.env.APANIH_APIFY_BASE ?? '');
    if (['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname) && (u.protocol === 'http:' || u.protocol === 'https:')) return u.origin;
  } catch { /* unset or not a link: use Apify */ }
  return 'https://api.apify.com';
}

async function viaApify(url, max, token) {
  const base = apifyBase();
  const res = await fetch(`${base}/v2/acts/clockworks~tiktok-comments-scraper/run-sync-get-dataset-items`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(APIFY_TIMEOUT_MS),
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ postURLs: [url], commentsPerPost: max }) });
  if (!res.ok) throw new Error(`Apify answered ${res.status}`);
  const items = await res.json();
  // The key is redacted from comment text BEFORE truncation, so an echoed key can never be saved, whole or cut.
  const scrub = (c) => (c && token ? { ...c, text: String(c.text ?? '').split(token).join('[redacted]') } : c); // coerce first: text may arrive as an array
  return (Array.isArray(items) ? items : []).slice(0, max).map((c) => fromApify(scrub(c)));
}

export async function getComments(url, meta, { max = 50, apifyToken = process.env.APANIH_APIFY_TOKEN ?? process.env.APIFY_TOKEN } = {}) {
  const extractor = String(meta?.extractor ?? '').toLowerCase();
  const count = num(meta?.comment_count);
  const out = (status, source, comments, note) => ({ status, source, count_on_platform: count, comments, note });
  try {
    if (count === 0) return out('empty', null, [], 'The platform reports 0 comments.');
    let comments, source;
    if (extractor === 'youtube' || extractor === 'instagram') { source = 'yt-dlp'; comments = await viaYtdlp(url, extractor, max); }
    else if (extractor === 'tiktok' && apifyToken) { source = 'apify'; comments = await viaApify(url, max, apifyToken); }
    else return out('count-only', null, [], extractor === 'tiktok' ? 'TikTok comment text needs an Apify token; only the count is known.' : 'Comment text is not available for this platform; only the count is known.');
    if (!comments.length) return out('unavailable', source, [], 'The source returned no comments although the platform shows some.');
    return out('returned', source, comments, '');
  } catch (e) {
    // A fixed note: an error message can carry response content (commenter names) or the token, so none of it is kept.
    void e;
    return out('unavailable', null, [], 'Comments could not be fetched (the comment service failed or returned something unreadable).');
  }
}
