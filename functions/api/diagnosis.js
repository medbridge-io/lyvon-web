// Cloudflare Pages Function: POST /api/diagnosis
// Free 15-minute oral diagnosis: student details + 3 recorded answers (q4 still accepted).
// Forwards to the LYVON diagnosis Apps Script web app, which saves the recordings to Drive,
// adds a row to the diagnosis sheet and emails the team.
// Env (Pages → Settings → Variables, type "Secret"): DIAG_SCRIPT_URL, and DIAG_SECRET (falls back to APPS_SCRIPT_SECRET)
// Optional TURNSTILE_SECRET: same behaviour as /api/lesson-request.
const MAX = 12_000_000;            // whole request (base64 audio included)
const AUDIO_MAX = 2_800_000;       // one answer, base64 chars (~2 MB of audio; 90 s at 48 kbps is ~0.55 MB)
const FIELD_MAX = 300;
const FIELDS = ['name', 'grade', 'school', 'exam', 'email', 'messenger', 'siteLang', 'page'];
const MIMES = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/aac', 'audio/x-m4a'];
const SITE = /^https:\/\/([a-z0-9-]+\.)?(lyvon\.io|lyvon-web\.pages\.dev)(\/|$)/i;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const clean = v => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, FIELD_MAX);

export async function onRequestPost({ request, env }) {
  const SECRET = env.DIAG_SECRET || env.APPS_SCRIPT_SECRET;
  if (!env.DIAG_SCRIPT_URL || !SECRET) return json({ ok: false, error: 'not_configured' }, 500);
  const origin = request.headers.get('origin') || request.headers.get('referer') || '';
  if (!SITE.test(origin)) return json({ ok: false, error: 'origin' }, 403);
  const len = +(request.headers.get('content-length') || 0);
  if (len > MAX) return json({ ok: false, error: 'too_large' }, 413);
  const raw = await request.text();
  if (raw.length > MAX) return json({ ok: false, error: 'too_large' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, error: 'bad_json' }, 400); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'bad_json' }, 400);
  if (body.company) return json({ ok: true }); // honeypot
  if (env.TURNSTILE_SECRET) {
    const tok = typeof body.cf === 'string' ? body.cf.slice(0, 2048) : '';
    if (!tok) return json({ ok: false, error: 'captcha' }, 403);
    let v = null;
    try {
      const f = new FormData(); f.append('secret', env.TURNSTILE_SECRET); f.append('response', tok);
      const ip = request.headers.get('cf-connecting-ip'); if (ip) f.append('remoteip', ip);
      v = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f })).json();
    } catch (e) { console.error('diagnosis: turnstile', String(e)); }
    const codes = v ? (v['error-codes'] || []) : ['unreachable'];
    const ourFault = codes.some(c => ['invalid-input-secret', 'missing-input-secret', 'unreachable', 'internal-error'].includes(c));
    if (!ourFault && !(v && v.success)) return json({ ok: false, error: 'captcha' }, 403);
  }
  const src = body.data && typeof body.data === 'object' ? body.data : {};
  const d = {};
  for (const k of FIELDS) d[k] = clean(src[k]);
  if (!d.name || !d.grade || !d.exam || !d.email || src.consent !== true) return json({ ok: false, error: 'missing' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return json({ ok: false, error: 'email' }, 400);
  d.consent = true;
  const list = Array.isArray(body.audio) ? body.audio : [];
  const audio = [];
  for (const a of list) {
    const q = +a?.q, mime = String(a?.mime || '').split(';')[0].toLowerCase(), b = typeof a?.b64 === 'string' ? a.b64 : '';
    if (!(q >= 1 && q <= 4) || audio.some(x => x.q === q)) continue;
    if (!MIMES.includes(mime) || !b || b.length > AUDIO_MAX || !/^[A-Za-z0-9+/=]+$/.test(b)) return json({ ok: false, error: 'audio' }, 400);
    audio.push({ q, mime, sec: Math.min(Math.max(+a.sec || 0, 0), 120), b64: b });
  }
  if (audio.length < 3 || ![1, 2, 3].every(n => audio.some(x => x.q === n))) return json({ ok: false, error: 'audio_missing' }, 400);
  const payload = JSON.stringify({ secret: SECRET, data: d, audio });
  for (let i = 0; i < 2; i++) {
    let r;
    try { r = await fetch(env.DIAG_SCRIPT_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: payload, redirect: 'follow' }); }
    catch (e) { console.error('diagnosis: network error', i, String(e)); continue; }
    const t = await r.text();
    let j; try { j = JSON.parse(t); } catch { j = null; }
    if (j && j.ok) return json({ ok: true });
    console.error('diagnosis: upstream', r.status, j ? j.error : t.slice(0, 200));
    return json({ ok: false, error: 'upstream' }, 502);
  }
  return json({ ok: false, error: 'upstream' }, 502);
}
export const onRequest = () => json({ ok: false, error: 'method' }, 405);
