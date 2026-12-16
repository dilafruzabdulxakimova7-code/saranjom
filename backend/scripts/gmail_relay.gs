/**
 * SARANJOM - Gmail ko'prigi (Google Apps Script). Render'ning bepul tarifida SMTP yopiq, shuning uchun xat shu skript orqali ketadi.
 * 1) script.google.com > New project > Code.gs'dagi hamma narsani o'chirib, shu faylni qo'ying
 * 2) TOKEN'ni o'zingiz o'ylab topgan uzun maxfiy so'zga almashtiring
 * 3) Deploy > New deployment > Web app: Execute as = Me, Who has access = Anyone. Ruxsat so'ralsa: Allow
 * 4) Web app URL (.../exec) > Render EMAIL_RELAY_URL; TOKEN > Render EMAIL_RELAY_TOKEN
 * Kodni o'zgartirsangiz: Deploy > Manage deployments > Edit > New version.
 */
const TOKEN = "BU-YERGA-UZUN-MAXFIY-SOZ-YOZING";

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.token !== TOKEN) return out({ ok: false, error: "token" });
    if (!d.to || !d.subject) return out({ ok: false, error: "to/subject" });
    MailApp.sendEmail({ to: d.to, subject: d.subject, body: d.body || "", name: d.name || "SARANJOM" });
    return out({ ok: true, left: MailApp.getRemainingDailyQuota() });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

function doGet() { return out({ ok: true, service: "SARANJOM Gmail relay" }); }

function out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
