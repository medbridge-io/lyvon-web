/**
 * LYVON Partnership Receiver — e-mails each LYVON Global website inquiry to partnerships@lyvon.io.
 * The website server (/api/partnership) posts here with a shared secret; without it the request is refused.
 * One-time setup: run setupSecret() once → copy the value from the log into Cloudflare Pages
 * (lyvon-web › Settings › Variables and Secrets, type Secret) as PARTNER_SCRIPT_SECRET.
 */
const TO = 'partnerships@lyvon.io';

function setupSecret() {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty('SECRET');
  if (!s) { s = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); p.setProperty('SECRET', s); }
  Logger.log('PARTNER_SCRIPT_SECRET = ' + s);
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || body.secret !== secret) return out_({ ok: false, error: 'unauthorized' });
    const d = body.data || {};
    MailApp.sendEmail({
      to: TO, replyTo: String(d.email || ''), name: 'LYVON Global',
      subject: 'LYVON Global 파트너십 문의 — ' + String(d.org || '').slice(0, 80),
      body: ['회사: ' + d.org, '담당자: ' + d.name, '이메일: ' + d.email, '사이트 언어: ' + d.siteLang, '페이지: ' + d.page, '', String(d.message || '')].join('\n')
    });
    return out_({ ok: true });
  } catch (err) { return out_({ ok: false, error: String(err).slice(0, 200) }); }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
