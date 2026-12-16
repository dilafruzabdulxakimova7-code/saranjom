/**
 * Gmail orqali xat yuborish (Render free'da SMTP bloklangan).
 * 1) script.google.com > Yangi loyiha > shu kodni qo'ying
 * 2) TOKEN'ni o'zingiz o'ylab topgan uzun maxfiy qiymatga almashtiring
 * 3) Deploy > New deployment > Web app (Execute as: Me, Access: Anyone) > URL'ni nusxalang
 * 4) Render env: EMAIL_RELAY_URL = shu URL, EMAIL_RELAY_TOKEN = TOKEN
 */
const TOKEN = 'BU-YERGA-UZUN-MAXFIY-QIYMAT';
function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.token !== TOKEN) return out({ok: false});
    GmailApp.sendEmail(d.to, d.subject, d.body, {name: 'SARANJOM'});
    return out({ok: true});
  } catch (err) { return out({ok: false}); }
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
