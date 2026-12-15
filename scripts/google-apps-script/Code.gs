// SARANJOM login codes, sent from your Gmail. Paste this file into https://script.google.com.
// Setup: docs/EMAIL_APPS_SCRIPT.md. Limit of an ordinary Gmail account: 100 letters a day.

var TITLES = {
  signup: ['tasdiqlash kodi', 'Emailingizni tasdiqlang'],
  recovery: ['parolni tiklash kodi', 'Parolni tiklash'],
  magiclink: ['kirish kodi', 'Saytga kirish'],
};

/** Run once by hand: creates the 32-character shared secret and prints it in the log. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SECRET');
  if (!secret || secret.length !== 32) {
    secret = Utilities.getUuid().replace(/-/g, '');
    props.setProperty('SECRET', secret);
  }
  console.log('SECRET: ' + secret);
}

/** Run by hand: sends a sample letter to your own address. */
function testEmail() {
  send(Session.getEffectiveUser().getEmail(), '123456', 'signup');
}

function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (error) {
    return reply('bad_request');
  }
  var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret || data.secret !== secret) return reply('forbidden');
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(data.to) || !/^\d{6,10}$/.test(data.code)) return reply('bad_request');
  send(data.to, data.code, data.kind);
  return reply('sent');
}

function send(to, code, kind) {
  var title = TITLES[kind] || ['kod', 'Tasdiqlash kodi'];
  var note = 'Kod 10 daqiqa amal qiladi. Uni hech kimga bermang. Agar bu siz bo‘lmasangiz, xatni e’tiborsiz qoldiring.';
  var russian = 'Ваш код SARANJOM: ' + code + '. Действует 10 минут. Никому его не сообщайте.';
  var html =
    '<div style="background:#faf8f3;padding:24px;font-family:Arial,sans-serif;color:#10231c">' +
    '<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px">' +
    '<div style="font-size:20px;font-weight:bold;color:#0b4f3c">SARANJOM</div>' +
    '<h1 style="font-size:20px">' + title[1] + '</h1>' +
    '<div style="font-size:32px;font-weight:bold;letter-spacing:8px;background:#e3f5ec;border-radius:12px;padding:16px;text-align:center">' + code + '</div>' +
    '<p style="font-size:13px;color:#5b6b65">' + note + '</p>' +
    '<p style="font-size:13px;color:#5b6b65">' + russian + '</p>' +
    '</div></div>';
  MailApp.sendEmail({
    to: to,
    subject: 'SARANJOM: ' + title[0],
    body: title[1] + ': ' + code + '\n\n' + note + '\n\n' + russian,
    htmlBody: html,
    name: 'SARANJOM',
  });
}

function reply(status) {
  return ContentService.createTextOutput(JSON.stringify({ status: status })).setMimeType(ContentService.MimeType.JSON);
}
