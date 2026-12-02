// Cloudflare Pages Function: POST /api/partnership  (LYVON Global partnership inquiry form)
// Delivery:
//  1) PARTNER_SCRIPT_SECRET set (URL below, or PARTNER_SCRIPT_URL to override) → forwards to the "LYVON Partnership Receiver" Apps Script,
//     which e-mails partnerships@lyvon.io (Reply-To: the sender) and logs the inquiry.
//  2) Otherwise → falls back to the lesson-request Apps Script (APPS_SCRIPT_URL), so no inquiry is ever lost;
//     it then arrives in the lead sheet and in the hello@lyvon.io team e-mail, marked "LYVON Global partnership".
// Optional TURNSTILE_SECRET: same check as the lesson form.
// Deployed web app of the "LYVON Partnership Receiver" Apps Script (patrick@lyvon.io). Not a secret: it refuses requests without PARTNER_SCRIPT_SECRET.
const PARTNER_URL = 'https://script.google.com/macros/s/AKfycbyKVCsyTYCjn3iJpf-1hc55kHvFyzW2fzXmxhEQpkdDb_rStOOM1vsoRqX1nbtpJszK/exec';
const MAX = 12000;
const FIELD_MAX = 2000;
const SITE = /^https:\/\/([a-z0-9-]+\.)?(lyvon\.io|lyvon-web\.pages\.dev)(\/|$)/i;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const clean = v => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, FIELD_MAX);

async function turnstileOk(env, request, tok) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!tok) return false;
  let v = null;
  try {
    const f = new FormData();
    f.append('secret', env.TURNSTILE_SECRET); f.append('response', String(tok).slice(0, 2048));
    const ip = request.headers.get('cf-connecting-ip'); if (ip) f.append('remoteip', ip);
    v = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: f })).json();
  } catch (e) { console.error('partnership: turnstile', String(e)); }
  const codes = v ? (v['error-codes'] || []) : ['unreachable'];
  if (codes.some(c => ['invalid-input-secret', 'missing-input-secret', 'unreachable', 'internal-error'].includes(c))) return true; // our side broken: never block people
  return !!(v && v.success);
}

async function post(url, payload) {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), redirect: 'follow' });
      const t = await r.text();
      let j; try { j = JSON.parse(t); } catch { j = null; }
      if (j && j.ok) return true;
      console.error('partnership: upstream', r.status, j ? j.error : t.slice(0, 200));
      return false;
    } catch (e) { console.error('partnership: network', i, String(e)); }
  }
  return false;
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('origin') || request.headers.get('referer') || '';
  if (!SITE.test(origin)) return json({ ok: false, error: 'origin' }, 403);
  const raw = await request.text();
  if (raw.length > MAX) return json({ ok: false, error: 'too_large' }, 413);
  let body; try { body = JSON.parse(raw); } catch { return json({ ok: false, error: 'bad_json' }, 400); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'bad_json' }, 400);
  if (body.hp) return json({ ok: true }); // honeypot
  if (!(await turnstileOk(env, request, body.cf))) return json({ ok: false, error: 'captcha' }, 403);
  const s = body.data && typeof body.data === 'object' ? body.data : {};
  const d = { org: clean(s.org), name: clean(s.name), email: clean(s.email), message: clean(s.message),
    siteLang: clean(s.siteLang).slice(0, 10), page: clean(s.page).slice(0, 200), consent: s.consent === true };
  if (!d.org || !d.name || !d.email || !d.message || !d.consent) return json({ ok: false, error: 'missing' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return json({ ok: false, error: 'email' }, 400);

  if (env.PARTNER_SCRIPT_SECRET) {
    if (await post(env.PARTNER_SCRIPT_URL || PARTNER_URL, { secret: env.PARTNER_SCRIPT_SECRET, data: d })) return json({ ok: true, via: 'partnerships' });
  }
  if (env.APPS_SCRIPT_URL && env.APPS_SCRIPT_SECRET) {
    const lead = { type: 'lesson', name: d.name, email: d.email, consent: true, siteLang: d.siteLang, replyLang: d.siteLang,
      situation: 'Partnership inquiry', targetField: 'LYVON Global', source: 'web · ' + d.page + ' · global-partnership',
      concerns: 'LYVON Global partnership — Company: ' + d.org + ' — ' + d.message };
    if (await post(env.APPS_SCRIPT_URL, { secret: env.APPS_SCRIPT_SECRET, company: '', data: lead })) return json({ ok: true, via: 'lead-sheet' });
  }
  return json({ ok: false, error: 'upstream' }, 502);
}
export const onRequest = () => json({ ok: false, error: 'method' }, 405);
