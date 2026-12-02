/**
 * LYVON Partnership Receiver (optional) — e-mails each LYVON Global inquiry to partnerships@lyvon.io.
 * Until this is deployed, /api/partnership saves inquiries to the lesson lead sheet instead (hello@lyvon.io e-mail).
 * Setup: new Apps Script project → paste → Project settings › Script properties: SECRET = <long random string>
 *        → Deploy › Web app (Execute as: me, Who has access: Anyone) → copy the URL.
 *        Cloudflare Pages › lyvon-web › Settings › Variables (Secret): PARTNER_SCRIPT_URL = URL, PARTNER_SCRIPT_SECRET = SECRET.
 */
const TO = 'partnerships@lyvon.io';
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.secret !== PropertiesService.getScriptProperties().getProperty('SECRET')) return out_({ ok: false, error: 'unauthorized' });
    const d = body.data || {};
    MailApp.sendEmail({
      to: TO, replyTo: d.email, name: 'LYVON Global',
      subject: 'LYVON Global 파트너십 문의 — ' + d.org,
      body: ['회사: ' + d.org, '담당자: ' + d.name, '이메일: ' + d.email, '언어: ' + d.siteLang, '페이지: ' + d.page, '', d.message].join('\n')
    });
    return out_({ ok: true });
  } catch (err) { return out_({ ok: false, error: String(err).slice(0, 200) }); }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
