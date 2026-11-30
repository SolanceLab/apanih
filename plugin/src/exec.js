// Required Notice: Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
// Copyright (c) 2026 House of Solance (https://github.com/SolanceLab)
import { spawn } from 'node:child_process';

// Runs a binary with an argv array (never a shell). Resolves {code, stdout, stderr, timedOut}.
// The child runs in its own process group; on timeout the whole group is killed and we return
// at once, even if a descendant still holds the output pipes open.
// Keys Apanih itself uses never reach a child program (yt-dlp, npx and the package npx runs).
export const SECRET_ENV = ['APIFY_TOKEN', 'APIFY_API_TOKEN', 'APANIH_APIFY_TOKEN'];
export const childEnv = (base) => Object.fromEntries(Object.entries(base).filter(([k]) => !SECRET_ENV.includes(k.toUpperCase())));

export function exec(bin, args, { timeoutMs = 300_000, maxBytes = 100 * 1024 * 1024, env } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { shell: false, detached: true, env: childEnv(env ?? process.env), stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false, size = 0, done = false;
    const finish = (fn) => { if (done) return; done = true; clearTimeout(timer); fn(); };
    const timer = setTimeout(() => {
      timedOut = true;
      try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
      finish(() => {
        child.stdout.destroy();
        child.stderr.destroy();
        resolve({ code: null, stdout, stderr, timedOut });
      });
    }, timeoutMs);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (d) => { size += d.length; if (size <= maxBytes) stdout += d; });
    child.stderr.on('data', (d) => { if (stderr.length < maxBytes) stderr += d; });
    child.on('error', (e) => finish(() => reject(new Error(`could not start ${bin}: ${e.message}`))));
    child.on('close', (code) => finish(() => resolve({ code, stdout, stderr, timedOut })));
  });
}
