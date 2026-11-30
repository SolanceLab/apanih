// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Accuracy check: 0 AI tokens, runs before anything reads the bundle.

const PRIVATE_V4 = [/^10\./, /^127\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^0\./];

// Returns {ok, detail}. Public http(s) links only.
export function validateUrl(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 2048) return { ok: false, detail: 'link missing or too long' };
  if (/[\s\u0000-\u001f]/.test(raw)) return { ok: false, detail: 'link contains spaces or control characters' };
  // A backslash is read as "/" by a browser-style parser but as part of the host by others (yt-dlp), so the
  // link we check and the link a tool fetches could differ. Refuse it; callers pass on `href`, our serialization.
  if (raw.includes('\\')) return { ok: false, detail: 'links with a backslash are rejected' };
  let u;
  try { u = new URL(raw); } catch { return { ok: false, detail: 'not a valid link' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, detail: 'only http(s) links are accepted' };
  if (u.username || u.password) return { ok: false, detail: 'links with credentials are rejected' };
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (host.startsWith('[') || host.includes(':')) return { ok: false, detail: 'IP address links are rejected' };
  if (/^[0-9.]+$/.test(host) || /^0x/i.test(host) || /^[0-9]+$/.test(host.split('.').pop())) {
    return { ok: false, detail: PRIVATE_V4.some((p) => p.test(host)) ? 'private address rejected' : 'numeric hosts are rejected' };
  }
  if (host === 'localhost' || !host.includes('.') || /\.(local|localhost|internal|lan|home|corp)$/.test(host)) {
    return { ok: false, detail: 'local or internal host rejected' };
  }
  return { ok: true, detail: 'public http(s) link', href: u.href };
}

const MEDIA_EXT = /\.(mp4|webm|mov|m4v|mkv)$/i;
const safeDecode = (x) => { try { return decodeURIComponent(x); } catch { return x; } };
export const stripMediaExt = (name) => String(name).replace(MEDIA_EXT, '');

// Filename (extension stripped) when the link points straight at a media file, else null.
export function directMediaName(raw) {
  try {
    const last = new URL(raw).pathname.split('/').filter(Boolean).at(-1);
    return last && MEDIA_EXT.test(safeDecode(last)) ? stripMediaExt(safeDecode(last)) : null;
  } catch { return null; }
}

// What a link claims the video id is, by platform URL shape. Used only to catch a link that
// contradicts the id yt-dlp reported; it is never the source of truth for the id.
export function videoIdFromUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music|vm|vt)\./, '');
  const seg = u.pathname.split('/').filter(Boolean).map(safeDecode);
  const after = (...keys) => { const i = seg.findIndex((x) => keys.includes(x)); return i >= 0 ? seg[i + 1] ?? null : null; };
  if (host === 'youtu.be') return seg[0] ?? null;
  if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
    const fromPath = after('shorts', 'embed', 'live', 'v'); // a path id wins over any ?v=
    return fromPath ?? (seg[0] === 'watch' ? u.searchParams.get('v') : null);
  }
  if (host.endsWith('tiktok.com')) return after('video', 'photo');
  if (host.endsWith('instagram.com')) return after('reel', 'reels', 'p', 'tv');
  return null;
}

// Video id from a recognised YouTube thumbnail link only: https://<ytimg/youtube image host>/vi/<id>/... (or vi_webp).
// Any other host or path shape yields null: an ID-shaped segment on some other CDN proves nothing.
const THUMB_HOST = /^(i\d*\.ytimg\.com|img\.youtube\.com)$/;
export function thumbnailVideoId(thumb) {
  try {
    const u = new URL(thumb);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!THUMB_HOST.test(u.hostname.toLowerCase())) return null;
    const seg = u.pathname.split('/').filter(Boolean);
    return (seg[0] === 'vi' || seg[0] === 'vi_webp') && /^[\w-]{6,}$/.test(seg[1] ?? '') && seg.length >= 3 ? seg[1] : null;
  } catch { return null; }
}

const norm = (s) => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
const nonEmpty = (v) => Array.isArray(v) && v.length > 0;

// Secondary evidence: words from yt-dlp's title/description (our own call) must show up in the transcript or OCR text.
export const CONTENT_MIN_WORDS = 3;
export const CONTENT_MIN_RATIO = 0.3;
const words = (t) => new Set((String(t ?? '').toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []));
export function contentCheck(meta, bundle) {
  const want = words(`${meta?.title ?? ''} ${String(meta?.description ?? '').slice(0, 300)}`);
  const text = [...(bundle?.transcript ?? []).map((t) => t?.text), ...(bundle?.ocrResults ?? []).map((o) => (typeof o === 'string' ? o : o?.text))].join(' ');
  if (!want.size) return { pass: false, detail: 'no title or description words to compare' };
  const have = words(text);
  if (!have.size) return { pass: false, detail: 'no transcript or OCR text to compare' };
  const hit = [...want].filter((w) => have.has(w)).length;
  const pass = hit >= Math.min(CONTENT_MIN_WORDS, want.size) && hit / want.size >= CONTENT_MIN_RATIO;
  return { pass, detail: `${hit} of ${want.size} title/description words found in the transcript or OCR text` };
}

export function checkAccuracy({ requestedUrl, meta, bundle }) {
  const checks = [];
  const add = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail });

  const v = validateUrl(requestedUrl);
  add('public-url', v.ok, v.detail);

  const em = bundle?.metadata ?? {};
  const id = meta?.id == null ? null : String(meta.id);
  const engineUrl = em.url ?? null;
  const fileName = em.platform === 'direct' || directMediaName(meta?.url ?? '') || directMediaName(engineUrl ?? '')
    ? (directMediaName(engineUrl ?? '') ?? (em.title ? stripMediaExt(safeDecode(em.title)) : null)) : null;
  const direct = fileName !== null;
  const own = em.id ?? em.videoId ?? null;
  const ownExtractor = em.extractor ?? em.extractor_key ?? null;
  const same = (x, y) => (direct ? stripMediaExt(String(x)) === stripMediaExt(String(y)) : String(x) === String(y));
  // identity: 'proven' | 'unproven' | 'mismatch'. Title, uploader and duration are never proof of identity.
  let identity;
  if (!id) { identity = 'unproven'; add('same-video', false, 'not proven: no video id from yt-dlp'); }
  else if (own != null && !same(own, id)) { identity = 'mismatch'; add('same-video', false, `engine video id (${own}) is not ${id}`); }
  else if (own != null && ownExtractor && meta?.extractor && norm(ownExtractor) !== norm(meta.extractor)) {
    identity = 'mismatch'; add('same-video', false, `engine extractor (${ownExtractor}) is not ${meta.extractor}`);
  } else if (own != null) { identity = 'proven'; add('same-video', true, `engine's own id matches ${id}`); }
  else if (direct) { identity = 'unproven'; add('same-video', false, 'not proven: engine gives no independent id (direct media file; fields come from the link itself)'); }
  else {
    // The engine's link is an echo of the one Apanih supplied: it can contradict the id, never prove it.
    const urlId = engineUrl ? videoIdFromUrl(engineUrl) : null;
    const thumbId = em.thumbnailUrl ? thumbnailVideoId(em.thumbnailUrl) : null;
    if (urlId && urlId !== id) { identity = 'mismatch'; add('same-video', false, `engine link video id (${urlId}) is not ${id}`); }
    else if (thumbId && thumbId !== id) { identity = 'mismatch'; add('same-video', false, `engine thumbnail video id (${thumbId}) is not ${id}`); }
    else if (thumbId === id) { identity = 'proven'; add('same-video', true, `engine's YouTube thumbnail carries video id ${id}`); }
    else { identity = 'unproven'; add('same-video', false, 'not proven: engine gives no independent id'); }
  }

  const content = contentCheck(meta, bundle);
  add('content-match', content.pass, content.detail);

  if (em.title && meta?.title) {
    const [et, mt] = direct ? [stripMediaExt(safeDecode(em.title)), stripMediaExt(safeDecode(meta.title))] : [em.title, meta.title];
    const same = norm(et) === norm(mt);
    add('same-title', same, same ? 'titles match' : `title mismatch: engine "${em.title}" vs metadata "${meta.title}"`);
  } else {
    add('same-title', true, 'no title on one side; skipped');
  }

  const has = { transcript: nonEmpty(bundle?.transcript), frames: nonEmpty(bundle?.frames), ocr: nonEmpty(bundle?.ocrResults) };
  const any = has.transcript || has.frames || has.ocr;
  add('bundle-content', any, any
    ? `has ${Object.keys(has).filter((k) => has[k]).join(', ')}` : 'transcript, frames and ocr are all empty');

  const others = checks.filter((c) => c.name !== 'same-video' && c.name !== 'content-match').every((c) => c.pass);
  const ok = others && (identity === 'proven' || (identity === 'unproven' && content.pass));
  const label = identity === 'proven' ? 'id proven' : identity === 'unproven' && content.pass ? 'content-matched, id not proven' : identity === 'mismatch' ? 'different video' : 'id not proven';
  return { ok, label, checks };
}
