// Sozlamalar: administrator uchun kategoriyalarga bo'lingan sayt sozlamalari + hamma rol uchun profil va xavfsizlik bo'limlari.
// Har bir maydon serverda haqiqatan qo'llanadi (qoida, bildirishnoma, matn) — soxta tugma yo'q.
import { act, forms, inputs, refresh } from './bus.js';
import { LANGS, confirmBox, fmtStamp, get, go, html, icon, lang, loadCatalog, money, post, put, raw, state, t, toast } from './core.js';
import { installCard } from './pwa.js';
import { levelBadge } from './ui.js';
import { deviceName, passkeyCard, profileForms } from './views-shared.js';

// ---------- umumiy qobiq: chapda kategoriyalar, o'ngda tanlangani ----------
const shell = ({ base, cats, current, body, header }) => html`<div class="set-shell">
  <aside class="set-nav"><label class="set-search">${icon('search', 18)}<input type="search" data-input="set-filter" placeholder="${t('Sozlamani qidirish...')}" aria-label="${t('Sozlamani qidirish...')}"></label>
    <nav aria-label="${t('Sozlamalar')}">${cats.map(([key, ic, title, desc]) => html`<a class="set-cat ${key === current ? 'on' : ''}" href="#${base}?s=${key}" data-act="set-go" data-name="${title} ${desc}" ${key === current ? raw('aria-current="page"') : ''}>
      <span class="ic-bub sm">${icon(ic, 18)}</span><span class="grow"><b>${title}</b><small>${desc}</small></span></a>`)}</nav></aside>
  <section class="set-panel">${header}${body}</section></div>`;
inputs['set-filter'] = (el) => {
  const q = el.value.trim().toLowerCase();
  document.querySelectorAll('.set-cat').forEach((a) => { a.hidden = !!q && !a.dataset.name.toLowerCase().includes(q); });
};
// o'zgarishlar saqlanmagan bo'lsa, boshqa kategoriyaga o'tishdan oldin so'raladi
act['set-go'] = async (el, e) => {
  if (!document.querySelector('.set-form.dirty')) return;
  e.preventDefault();
  if (await confirmBox(t("Saqlanmagan o'zgarishlar bor. Baribir o'tasizmi?"), t("O'tish"))) { document.querySelector('.set-form')?.classList.remove('dirty'); go(el.getAttribute('href').slice(1)); }
};

// ---------- maydon turlari ----------
const L3 = [['uz', 'UZ'], ['ru', 'RU'], ['en', 'EN']];
const val = (v, k) => (v[k] ?? '');
function field(f, v) {
  const hint = f.hint ? html`<small class="hint">${f.hint}</small>` : '';
  if (f.type === 'toggle') return html`<label class="switch2"><input type="checkbox" name="${f.k}" ${v[f.k] ? 'checked' : ''}><span class="sw" aria-hidden="true"></span><span class="sw-t"><b>${f.label}</b>${f.hint ? html`<small>${f.hint}</small>` : ''}</span></label>`;
  if (f.type === 'i18n' || f.type === 'i18n-area') {
    return html`<div class="field i18n"><span class="lbl">${f.label}</span>${L3.map(([c, name]) => html`<label class="i18n-row"><i>${name}</i>${f.type === 'i18n'
      ? html`<input name="${f.k}_${c}" value="${val(v, `${f.k}_${c}`)}" maxlength="${f.max || 160}" ${f.ph ? raw(`placeholder="${f.ph}"`) : ''}>`
      : html`<textarea name="${f.k}_${c}" rows="${f.rows || 5}" maxlength="${f.max}">${val(v, `${f.k}_${c}`)}</textarea>`}</label>`)}${hint}</div>`;
  }
  if (f.type === 'select') return html`<label class="field"><span>${f.label}</span><select name="${f.k}">${f.options.map(([o, name]) => html`<option value="${o}" ${v[f.k] === o ? 'selected' : ''}>${name}</option>`)}</select>${hint}</label>`;
  return html`<label class="field"><span>${f.label}${f.unit ? html` <em class="unit">${f.unit}</em>` : ''}</span><input name="${f.k}" type="${f.type || 'text'}" value="${val(v, f.k)}" ${f.min != null ? raw(`min="${f.min}"`) : ''} ${f.max != null && f.type === 'number' ? raw(`max="${f.max}"`) : ''} ${f.step ? raw(`step="${f.step}"`) : ''} ${f.maxlength ? raw(`maxlength="${f.maxlength}"`) : ''}>${hint}</label>`;
}
const keysOf = (f) => (f.type === 'i18n' || f.type === 'i18n-area' ? L3.map(([c]) => `${f.k}_${c}`) : [f.k]);

function schema() {
  const langs = [['uz', "O'zbekcha"], ['ru', 'Русский'], ['en', 'English']];
  return {
    general: { ic: 'globe', title: t('Umumiy'), desc: t("Shior, til, ro'yxatdan o'tish, texnik ishlar"), sections: [
      [t('Shior'), t("Mijoz panelida va sahifalarda ko'rinadi"), [{ k: 'tagline', type: 'i18n', label: t('Shior'), max: 120 }]],
      [t('Til'), '', [{ k: 'default_language', type: 'select', label: t("Boshlang'ich til"), hint: t("Tilini tanlamagan yangi mehmon uchun (brauzeri rus tilida bo'lsa — rus tili)"), options: langs }]],
      [t("Ro'yxatdan o'tish"), t("O'chirilsa, tegishli rol uchun yangi akkaunt ochilmaydi; mavjudlar kirishda davom etadi"), [
        { k: 'allow_customer_signup', type: 'toggle', label: t("Mijozlar ro'yxatdan o'tishi mumkin") }, { k: 'allow_cleaner_signup', type: 'toggle', label: t('Tozalovchilar ariza berishi mumkin') }]],
      [t('Texnik ishlar'), t("Yoqilsa, yangi buyurtma berib bo'lmaydi va saytning hamma sahifasida ogohlantirish chiqadi"), [{ k: 'maintenance', type: 'toggle', label: t('Texnik ishlar rejimi') }, { k: 'maintenance', type: 'i18n', label: t('Ogohlantirish matni'), max: 200 }]]] },
    contact: { ic: 'phone', title: t('Aloqa'), desc: t('Telefon, email, manzil, ish vaqti'), sections: [
      [t("Aloqa ma'lumotlari"), t('Bosh sahifadagi "Aloqa" bo\'limida ko\'rinadi'), [{ k: 'phone', label: t('Telefon'), maxlength: 30 }, { k: 'email', type: 'email', label: 'Email', maxlength: 120 }, { k: 'telegram', label: `Telegram (${t('foydalanuvchi nomi')})`, maxlength: 60 }, { k: 'instagram', label: `Instagram (${t('foydalanuvchi nomi')})`, maxlength: 60 }]],
      [t('Manzil va ish vaqti'), '', [{ k: 'address', type: 'i18n', label: t('Manzil'), max: 160 }, { k: 'hours', type: 'i18n', label: t('Ish vaqti'), max: 80, ph: '09:00 – 18:00' }]]] },
    booking: { ic: 'calendar', title: t('Buyurtma qoidalari'), desc: t('Vaqt, bekor qilish, limitlar'), sections: [
      [t('Vaqt'), t('Mijoz qaysi vaqtga buyurtma bera olishini belgilaydi'), [{ k: 'min_lead_hours', type: 'number', min: 0, max: 72, label: t('Eng kam oldindan'), unit: t('soat') }, { k: 'max_days_ahead', type: 'number', min: 1, max: 365, label: t("Eng ko'p oldindan"), unit: t('kun') },
        { k: 'work_start', type: 'number', min: 0, max: 23, label: t('Ish boshlanishi'), unit: t('soat') }, { k: 'work_end', type: 'number', min: 1, max: 24, label: t('Ish tugashi'), unit: t('soat') }]],
      [t('Bekor qilish'), t("Ishga belgilangan muddatdan kam vaqt qolganda bekor qilinsa, onlayn to'langan summaning faqat bir qismi qaytariladi"), [{ k: 'free_cancel_hours', type: 'number', min: 0, max: 168, label: t('Bepul bekor qilish muddati'), unit: t('soat') }, { k: 'late_refund_percent', type: 'number', min: 0, max: 100, label: t('Kech bekor qilinganda qaytariladi'), unit: '%' }]],
      [t('Limitlar'), '', [{ k: 'max_active_bookings', type: 'number', min: 1, max: 50, label: t('Mijozning faol buyurtmalari'), unit: t('ta') }, { k: 'min_order_total', type: 'number', min: 0, max: 10000000, step: 1000, label: t('Eng kam buyurtma summasi'), unit: t("so'm"), hint: t("0 — cheklov yo'q") }]]] },
    commission: { ic: 'cash', title: t('Narx va komissiya'), desc: t('Platforma ulushi, narxlar katalogi'), sections: [
      [t('Komissiya'), t("Faqat yangi buyurtmalarga qo'llanadi: eski buyurtmalarda komissiya o'zgarmaydi"), [{ k: 'percent', type: 'number', min: 0, max: 50, step: 0.5, label: t('Platforma komissiyasi'), unit: '%' }]]], extra: 'commission' },
    cleaners: { ic: 'users', title: t('Tozalovchilar'), desc: t('Tasdiqlash qoidalari va darajalar'), sections: [
      [t('Tasdiqlash'), t('Administrator arizani tasdiqlaganda tekshiriladi'), [{ k: 'require_documents', type: 'toggle', label: t('Hujjat va fotosurat majburiy'), hint: t("Yoqilsa, shaxsni tasdiqlovchi hujjat va fotosurat yuklanmagan arizani tasdiqlab bo'lmaydi") }]]], extra: 'levels' },
    notifications: { ic: 'bell', title: t('Bildirishnomalar'), desc: t('Administrator ogohlantirishlari'), sections: [
      [t('Administratorga'), t("O'chirilsa, shu turdagi voqea haqida administratorlarga bildirishnoma yozilmaydi (voqeaning o'zi saqlanadi)"), [
        { k: 'admin_application', type: 'toggle', label: t('Yangi tozalovchi arizasi') }, { k: 'admin_complaint', type: 'toggle', label: t('Yangi shikoyat') }, { k: 'admin_contact', type: 'toggle', label: t('Yangi aloqa xabari') }]]], extra: 'notice' },
    map: { ic: 'map', title: t('Xarita va joylashuv'), desc: t('Jonli kuzatuv, ulashish vaqti, xarita rasmlari'), sections: [
      [t('Jonli kuzatuv'), t("Tozalovchi joylashuvini o'zi ulashadi; faqat oxirgi nuqta saqlanadi va ish tugagach o'chiriladi"), [
        { k: 'tracking_enabled', type: 'toggle', label: t('Joylashuvni kuzatishga ruxsat') }, { k: 'tracking_window_hours', type: 'number', min: 1, max: 24, label: t('Ishdan necha soat oldin ulashish mumkin'), unit: t('soat') }]],
      [t('Xarita rasmlari'), t("Yoqilsa, xarita fonida OpenStreetMap rasmlari yuklanadi: foydalanuvchi brauzeri openstreetmap.org serveriga murojaat qiladi. O'chirilsa, sxematik xarita ko'rsatiladi"), [
        { k: 'tiles_enabled', type: 'toggle', label: t('OpenStreetMap fonini yuklash') }]]] },
    contracts: { ic: 'shield', title: t('Shartnomalar'), desc: t('Kompaniya ma\'lumotlari, shartnoma versiyasi'), sections: [
      [t('Kompaniya rekvizitlari'), t('Shartnoma va dalolatnomalarda chiqadi'), [{ k: 'company_name', label: t('Kompaniya nomi'), maxlength: 120 }, { k: 'company_inn', label: t('STIR'), maxlength: 20 },
        { k: 'company_address', label: t('Yuridik manzil'), maxlength: 200 }, { k: 'company_director', label: t('Direktor'), maxlength: 80 }, { k: 'company_bank', label: t('Bank va hisob raqami'), maxlength: 200 }]],
      [t('Hamkorlik shartnomasi'), t('Versiya oshirilsa, tozalovchilar shartnomani qaytadan qabul qiladi'), [{ k: 'offer_version', type: 'number', min: 1, max: 10000, label: t('Shartnoma versiyasi') },
        { k: 'require_partner_agreement', type: 'toggle', label: t('Qabul qilmagan tozalovchi ish ololmasin') }]]] },
    content: { ic: 'log', title: t('Kontent'), desc: t("E'lon, foydalanish shartlari, maxfiylik"), sections: [
      [t("E'lon"), t("Yoqilsa, saytning yuqorisida hammaga ko'rinadi (aksiya, yangilik, ogohlantirish)"), [{ k: 'announcement_on', type: 'toggle', label: t("E'lonni ko'rsatish") }, { k: 'announcement_kind', type: 'select', label: t('Turi'), options: [['info', t("Ma'lumot")], ['warn', t('Ogohlantirish')], ['ok', t('Xushxabar')]] }, { k: 'announcement', type: 'i18n', label: t('Matn'), max: 240 }]],
      [t('Foydalanish shartlari'), t('Bo\'sh qoldirilsa, tayyor matn ko\'rsatiladi. Bo\'sh qator abzatsni ajratadi; "## " bilan boshlangan qator — sarlavha'), [{ k: 'terms', type: 'i18n-area', label: t('Matn'), max: 20000, rows: 8 }]],
      [t('Maxfiylik siyosati'), t("Bo'sh qoldirilsa, tayyor matn ko'rsatiladi"), [{ k: 'privacy', type: 'i18n-area', label: t('Matn'), max: 20000, rows: 8 }]]] },
  };
}

// ---------- administrator sozlamalari ----------
const ADMIN_CATS = () => {
  const s = schema();
  return [...['general', 'contact', 'booking', 'commission', 'cleaners', 'notifications', 'map', 'contracts', 'content'].map((k) => [k, s[k].ic, s[k].title, s[k].desc]),
    ['catalog', 'tag', t('Katalog'), t("Xizmat, qo'shimcha xizmat va tumanlar")], ['system', 'shield', t('Tizim va xavfsizlik'), t('Holat, tekshiruv, zaxira, test xat')], ['audit', 'log', t('Jurnal'), t("Kim nimani o'zgartirgan")]];
};

const sectionHtml = ([title, desc, fields], v) => html`<fieldset class="set-sec"><legend>${title}</legend>${desc ? html`<p class="muted">${desc}</p>` : ''}<div class="set-grid">${fields.map((f) => field(f, v))}</div></fieldset>`;

function commissionExample(percent) {
  const sample = 100000, c = Math.round((sample * percent * 100 + 5000) / 10000);
  return html`<div class="calc-ex" id="commission-ex" aria-live="polite"><b>${t('Misol')}</b><span>${money(sample)} → ${t('platforma')}: ${money(c)} · ${t('tozalovchiga')}: ${money(sample - c)}</span></div>`;
}
const LEVEL_ROWS = [['bronze', '1', '—', '—'], ['silver', '10', '4.3', '3'], ['gold', '30', '4.6', '8'], ['diamond', '100', '4.8', '20']];
const extra = (kind, v) => {
  if (kind === 'commission') return html`${commissionExample(v.percent)}<a class="btn ghost" href="#/admin/catalog">${icon('tag', 18)} ${t('Narxlar katalogini ochish')}</a>`;
  if (kind === 'levels') {
    return html`<fieldset class="set-sec"><legend>${t('Daraja shartlari')}</legend><p class="muted">${t("Daraja bajarilgan ishlar va mijozlar bahosidan avtomatik hisoblanadi (kod orqali belgilangan, qo'lda berilmaydi).")}</p>
    <div class="table-card"><table class="mini"><thead><tr><th></th><th>${t('ish')}</th><th>${t('Reyting')}</th><th>${t('sharh')}</th></tr></thead><tbody>${LEVEL_ROWS.map(([l, a, b, c]) => html`<tr><td>${levelBadge(l)}</td><td>${a}</td><td>${b}</td><td>${c}</td></tr>`)}</tbody></table></div></fieldset>`;
  }
  return html`<p class="dr-note">${icon('info', 16)} ${t("Foydalanuvchilar o'z profilida chat va yangi takliflar bildirishnomasini o'chirishi mumkin. Buyurtma holati va xavfsizlik xabarlari doim keladi.")}</p>`;
};
const previewNotice = (v) => html`<div class="notice-preview ${v.announcement_kind}" id="notice-preview"><b>${t("Ko'rinishi")}:</b> <span>${v[`announcement_${lang}`] || v.announcement_uz || '—'}</span></div>`;

function readForm(form, group) {
  const def = schema()[group], out = {};
  for (const [, , fields] of def.sections) {
    for (const f of fields) {
      for (const k of keysOf(f)) {
        const el = form.elements[k];
        out[k] = f.type === 'toggle' ? el.checked : f.type === 'number' ? Number(el.value) : el.value.trim();
      }
    }
  }
  return out;
}
const snapshot = (form) => JSON.stringify([...new FormData(form)].concat([...form.querySelectorAll('input[type=checkbox]')].map((c) => [c.name, c.checked])));
const head = (ic, title, desc) => html`<header class="set-head"><span class="ic-bub">${icon(ic, 22)}</span><div><h2>${title}</h2><p class="muted">${desc}</p></div></header>`;

async function adminGroup(group) {
  const def = schema()[group], r = await get('/api/admin/settings/all'), v = r.groups[group];
  const body = html`<form class="set-form" data-form="set-save" data-group="${group}" novalidate>
    ${def.sections.map((s) => sectionHtml(s, v))}${def.extra ? extra(def.extra, v) : ''}${group === 'content' ? previewNotice(v) : ''}
    <footer class="set-foot"><span class="set-state" aria-live="polite"></span><button type="button" class="btn ghost" data-act="set-reset" data-group="${group}">${t('Standartga qaytarish')}</button><button class="btn" type="submit" disabled>${t('Saqlash')}</button></footer></form>`;
  return { header: head(def.ic, def.title, def.desc), body, mount: (root) => { const f = root.querySelector('.set-form'); f.dataset.init = snapshot(f); } };
}

// o'zgarishlarni kuzatish: tugma faqat o'zgarish bo'lganda yoqiladi
function track(e) {
  const f = e.target.closest?.('.set-form');
  if (!f) return;
  const dirty = snapshot(f) !== f.dataset.init;
  f.classList.toggle('dirty', dirty);
  f.querySelector('[type="submit"]').disabled = !dirty;
  f.querySelector('.set-state').textContent = dirty ? t("Saqlanmagan o'zgarishlar bor") : '';
  if (f.dataset.group === 'commission') {
    const box = document.getElementById('commission-ex');
    if (box) box.outerHTML = commissionExample(Number(f.elements.percent.value) || 0).s;
  }
  if (f.dataset.group === 'content') {
    const n = document.getElementById('notice-preview');
    if (n) { n.className = `notice-preview ${f.elements.announcement_kind.value}`; n.querySelector('span').textContent = f.elements[`announcement_${lang}`].value || f.elements.announcement_uz.value || '—'; }
  }
}
document.addEventListener('input', track);
document.addEventListener('change', track);

forms['set-save'] = async (form) => {
  const group = form.dataset.group;
  await put(`/api/admin/settings/${group}`, readForm(form, group));
  form.dataset.init = snapshot(form);
  form.classList.remove('dirty');
  form.querySelector('[type="submit"]').disabled = true;
  form.querySelector('.set-state').textContent = '';
  await loadCatalog(true);
  window.dispatchEvent(new Event('sj-catalog'));
  toast(t('Saqlandi'));
};
act['set-reset'] = async (el) => {
  if (!(await confirmBox(t("Bu bo'limdagi barcha sozlamalar standart qiymatga qaytariladi. Davom etasizmi?"), t('Qaytarish')))) return;
  await post(`/api/admin/settings/${el.dataset.group}/reset`);
  await loadCatalog(true);
  window.dispatchEvent(new Event('sj-catalog'));
  toast(t('Standart qiymatlar tiklandi'));
  refresh();
};

// ---------- tizim va xavfsizlik ----------
const age = (ts) => { if (!ts) return '—'; const s = Math.round(Date.now() / 1000 - ts); return s < 90 ? t('hozirgina') : s < 5400 ? t('{n} daqiqa oldin', { n: Math.round(s / 60) }) : t('{n} soat oldin', { n: Math.round(s / 3600) }); };
const dur = (s) => (s < 3600 ? `${Math.round(s / 60)} ${t('daq')}` : s < 172800 ? `${Math.round(s / 3600)} ${t('soat')}` : `${Math.round(s / 86400)} ${t('kun')}`);
const row = (ok, label, hint) => html`<li class="chk ${ok === true ? 'ok' : ok === false ? 'bad' : 'warn'}"><span class="chk-i">${icon(ok === true ? 'check' : ok === false ? 'x' : 'info', 16)}</span><span class="grow"><b>${label}</b>${hint ? html`<small>${hint}</small>` : ''}</span></li>`;
const tile = (label, value) => html`<div class="dr-stat"><b>${value}</b><span>${label}</span></div>`;

async function systemPanel() {
  const [s, r] = await Promise.all([get('/api/admin/system'), get('/api/admin/settings/all')]);
  const prod = s.env === 'production', g = r.groups;
  const checks = [
    row(s.https || !prod, t('HTTPS manzil'), s.https ? s.public_url : t('PUBLIC_URL https:// bilan boshlanishi kerak (passkey va xavfsiz cookie uchun)')),
    row(s.security.cookie_secure || !prod, t('Xavfsiz cookie'), ''),
    row(s.security.trusted_proxy_hops > 0 || !prod, t('Proksi ortidagi IP'), s.security.trusted_proxy_hops > 0 ? `TRUSTED_PROXY_HOPS = ${s.security.trusted_proxy_hops}${s.security.client_ip_header ? ` · ${s.security.client_ip_header}` : ''} · ${t('Sizning IP')}: ${s.your_ip}` : t("TRUSTED_PROXY_HOPS = 0: proksi ortida hamma foydalanuvchi bitta IP bo'lib ko'rinadi va kirish chegarasi hammaga birdan ta'sir qiladi")),
    row(s.email.configured ? true : prod ? false : null, t('Email yuborish'), s.email.configured ? (s.email.channel === 'relay' ? t("Gmail ko'prigi") : 'SMTP') : t("Sozlanmagan: ro'yxatdan o'tish va parolni tiklash kodlari yuborilmaydi")),
    row(s.persistence.enabled ? !s.persistence.last_error : prod ? false : null, t('Doimiy saqlash (Supabase)'), s.persistence.enabled ? (s.persistence.last_error ? s.persistence.last_error : `${t('Oxirgi zaxira')}: ${age(s.persistence.last_ok)}`) : t("Yoqilmagan: server qayta ishga tushganda ma'lumotlar yo'qolishi mumkin")),
    row(!(s.demo_mode && prod) || s.demo_sandbox, t('Demo rejim'), s.demo_mode ? (s.demo_sandbox ? t("Yoqilgan: demo hisoblar alohida bazada, haqiqiy ma'lumotga tegmaydi") : t("Yoqilgan: haqiqiy ishga tushirishda DEMO_MODE=0 qo'ying")) : t("O'chirilgan")),
    row(!(s.payment_test_mode && prod), t('Sinov karta'), s.payment_test_mode ? t('Yoqilgan (faqat demo uchun)') : t("O'chirilgan")),
    row(s.counts.users > 0, t('Administrator akkaunti'), ''),
    row(!g.general.maintenance, t('Texnik ishlar rejimi'), g.general.maintenance ? t("Yoqilgan: yangi buyurtma berib bo'lmaydi") : t("O'chirilgan")),
  ];
  const bad = checks.filter((c) => /chk bad/.test(c.s)).length, warn = checks.filter((c) => /chk warn/.test(c.s)).length;
  const counts = { users: t('Foydalanuvchilar'), bookings: t('Buyurtmalar'), cleaners: t('Tozalovchilar'), applications: t('Arizalar'), sessions: t('Faol sessiyalar'), passkeys: 'Passkey', photos: t('Suratlar') };
  const kv = [[t('Passkey domeni'), s.passkey_host], [t('Sessiya muddati'), `${s.security.session_hours} ${t('soat')}`], [t('Eslab qolmasdan'), `${s.security.short_session_hours} ${t('soat')}`], [t('Kirish urinishlari'), `${s.security.login_attempts} / ${Math.round(s.security.login_window_sec / 60)} ${t('daq')}`],
    [t("Ro'yxatdan o'tishda email kodi"), s.email.code_required ? t('Majburiy') : t("So'ralmaydi")], [t('Rasm hajmi'), `${s.security.max_image_mb} MB`]];
  return { header: head('shield', t('Tizim va xavfsizlik'), t("Faqat ko'rish uchun; sozlash muhit o'zgaruvchilari orqali")),
    body: html`<div class="card ready ${bad ? 'bad' : warn ? 'warn' : 'ok'}"><div class="row gap">${icon(bad ? 'x' : warn ? 'info' : 'check', 28)}<div><h3>${bad ? t('Jonli saytga chiqarishdan oldin tuzating') : warn ? t('Deyarli tayyor') : t('Hammasi joyida')}</h3><small>${t('Tayyorlik tekshiruvi')}: ${checks.length - bad - warn}/${checks.length}</small></div></div></div>
      <ul class="chk-list">${checks}</ul>
      <fieldset class="set-sec"><legend>${t('Muhit')}</legend><div class="dr-stats">${tile(t('Muhit'), s.env)}${tile(t('Versiya'), s.version)}${tile('Python', s.python)}${tile(t('Ishlash vaqti'), dur(s.uptime_s))}${tile(t('Baza hajmi'), `${s.db_size_kb} KB`)}</div></fieldset>
      <fieldset class="set-sec"><legend>${t('Xavfsizlik')}</legend><dl class="dr-kv">${kv.map(([k, x]) => html`<div><dt>${k}</dt><dd>${x}</dd></div>`)}</dl></fieldset>
      <fieldset class="set-sec"><legend>${t("Ma'lumotlar")}</legend><div class="dr-stats">${Object.entries(counts).map(([k, label]) => tile(label, s.counts[k]))}</div></fieldset>
      <div class="dr-actions"><button class="btn ghost" data-act="sys-test-email" ${s.email.configured ? '' : 'disabled'}>${icon('mail', 18)} ${t('Test xat yuborish')}</button><button class="btn ghost" data-act="sys-backup" ${s.persistence.enabled ? '' : 'disabled'}>${icon('download', 18)} ${t('Zaxirani hozir saqlash')}</button><a class="btn ghost" href="#/admin/audit">${icon('log', 18)} ${t('Jurnal')}</a></div>` };
}
act['sys-test-email'] = async (el) => {
  el.disabled = true;
  try { const r = await post('/api/admin/system/test-email'); toast(r.sent ? t("Test xat o'zingizning emailingizga yuborildi") : t("Yuborib bo'lmadi: email sozlamalarini tekshiring"), r.sent ? 'ok' : 'bad'); } finally { el.disabled = false; }
};
act['sys-backup'] = async (el) => {
  el.disabled = true;
  try { const r = await post('/api/admin/system/backup'); toast(r.ok ? t('Zaxira saqlandi') : t('Zaxira saqlanmadi'), r.ok ? 'ok' : 'bad'); refresh(); } finally { el.disabled = false; }
};

const linkPanel = (title, desc, ic, href, label) => ({ header: head(ic, title, desc), body: html`<div class="card"><p>${desc}</p><a class="btn" href="#${href}">${label}</a></div>` });

async function adminSettings({ query }) {
  const cats = ADMIN_CATS(), key = cats.some(([k]) => k === query.get('s')) ? query.get('s') : 'general';
  const p = key === 'system' ? await systemPanel()
    : key === 'catalog' ? linkPanel(t('Katalog'), t("Xizmatlar, qo'shimcha xizmatlar va tumanlar narxlari alohida sahifada tahrirlanadi."), 'tag', '/admin/catalog', t('Katalogni ochish'))
      : key === 'audit' ? linkPanel(t('Jurnal'), t("Sozlamalar va boshqa muhim amallarni kim, qachon o'zgartirgani jurnalda saqlanadi."), 'log', '/admin/audit', t('Jurnalni ochish')) : await adminGroup(key);
  return { title: t('Sozlamalar'), mount: p.mount, html: html`<h1>${t('Sozlamalar')}</h1>${shell({ base: '/admin/settings', cats, current: key, header: p.header, body: p.body })}` };
}

// ---------- profil va xavfsizlik (hamma rol) ----------
const ACCOUNT_CATS = (role) => [['profile', 'user', t('Profil'), t('Ism, telefon, til')], ['security', 'lock', t('Xavfsizlik'), t('Parol va passkey')], ['devices', 'globe', t('Qurilmalar'), t('Faol sessiyalar')],
  ['notifications', 'bell', t('Bildirishnomalar'), t('Qaysilari keladi')], ['appearance', 'sun', t("Ko'rinish"), t('Mavzu, til, animatsiya')], ['app', 'download', t('Ilova'), t("O'rnatish va offlayn")], ['privacy', 'shield', t('Maxfiylik'), t("Ma'lumotlarni yuklab olish, o'chirish")],
  ...(role === 'cleaner' ? [['cleaner', 'award', t('Tozalovchi profili'), t('Hududlar va hujjatlar')]] : [])];

const motionOn = () => { try { return localStorage.getItem('sjMotion') !== 'reduced'; } catch { return true; } };
const compactOn = () => { try { return localStorage.getItem('sjDensity') === 'compact'; } catch { return false; } };
export function applyDisplayPrefs() {
  document.body.classList.toggle('reduce-motion', !motionOn());
  document.body.classList.toggle('compact', compactOn());
}
const toggle = (attr, checked, label, hint) => html`<label class="switch2"><input type="checkbox" ${raw(attr)} ${checked ? 'checked' : ''}><span class="sw" aria-hidden="true"></span><span class="sw-t"><b>${label}</b><small>${hint}</small></span></label>`;

async function accountPanel(key) {
  const u = state.user;
  if (key === 'security') { const keys = await get('/api/account/passkeys'); return { header: head('lock', t('Xavfsizlik'), t('Parol va passkey')), body: html`${profileForms.password()}${passkeyCard(keys.items)}` }; }
  if (key === 'devices') {
    const sess = await get('/api/account/sessions');
    return { header: head('globe', t('Qurilmalar'), t('Hisobingizga kirilgan qurilmalar')), body: html`<div class="card"><div class="row between wrap"><h3>${t('Faol qurilmalar')}</h3><button class="btn ghost sm" data-act="logout-all">${t('Boshqa qurilmalardan chiqish')}</button></div>
      ${sess.items.map((s) => html`<div class="row between sess"><div><b>${s.current ? t('Shu qurilma') : deviceName(s.user_agent) || t('Qurilma')}</b><small>${s.ip} · ${fmtStamp(s.last_seen)}</small></div>${s.current ? '' : html`<button class="btn ghost sm" data-act="revoke" data-id="${s.id}">${t('Chiqarish')}</button>`}</div>`)}</div>` };
  }
  if (key === 'notifications') {
    const { prefs } = await get('/api/account/prefs');
    return { header: head('bell', t('Bildirishnomalar'), t('Qaysilari keladi')), body: html`<div class="card set-form-lite">${toggle('data-change="pref" data-key="chat"', prefs.chat, t('Chat xabarlari'), t('Yangi xabar kelganda bildirishnoma'))}
      ${u.role === 'cleaner' ? toggle('data-change="pref" data-key="offers"', prefs.offers, t('Yangi takliflar'), t('Hududingizdagi yangi buyurtmalar haqida')) : ''}
      <p class="dr-note">${icon('info', 16)} ${t('Buyurtma holati, tasdiqlash va xavfsizlik xabarlari doim keladi.')}</p></div>` };
  }
  if (key === 'appearance') {
    const seg = (name, change, items, current) => html`<div class="seg" role="radiogroup">${items.map(([v, label]) => html`<label><input type="radio" name="${name}" value="${v}" data-change="${change}" ${current === v ? 'checked' : ''}><span>${label}</span></label>`)}</div>`;
    return { header: head('sun', t("Ko'rinish"), t('Mavzu, til, animatsiya')), body: html`<div class="card"><h3>${t('Mavzu')}</h3>${seg('theme', 'theme-choice', [['system', t("Tizim bo'yicha")], ['light', t("Yorug'")], ['dark', t("Qorong'i")]], window.sjTheme.get())}
      <h3>${t('Til')}</h3>${seg('uilang', 'lang-choice', Object.entries(LANGS), lang)}</div>
      <div class="card set-form-lite">${toggle('data-change="motion"', motionOn(), t('Animatsiyalar'), t("O'chirilsa, harakatlar va o'tishlar kamayadi (sekin qurilmalar yoki qulaylik uchun)"))}
      ${toggle('data-change="density"', compactOn(), t("Ixcham ko'rinish"), t("Kartalar orasidagi masofa kamayadi: ekranga ko'proq ma'lumot sig'adi"))}</div>` };
  }
  if (key === 'app') return { header: head('download', t('Ilova'), t("O'rnatish va offlayn")), body: html`${installCard()}<div class="card"><p>${t("Ilova internetsiz ham ochiladi (ma'lumotlar yangilanishi uchun ulanish kerak).")}</p><a class="btn ghost" href="#/app">${t('Ilovani yuklab olish sahifasi')}</a></div>` };
  if (key === 'privacy') {
    return { header: head('shield', t('Maxfiylik'), t("Ma'lumotlarni yuklab olish, o'chirish")), body: html`<div class="card"><h3>${t("Ma'lumotlarimni yuklab olish")}</h3><p class="muted">${t("Profil, manzillar, buyurtmalar, sharhlar va qurilmalaringiz bitta JSON faylda. Parol va boshqa odamlarning ma'lumoti kirmaydi.")}</p><a class="btn ghost" href="/api/account/export" download>${icon('download', 18)} ${t('Yuklab olish')}</a></div>
    ${u.is_demo ? '' : profileForms.remove()}<p class="muted"><a href="#/privacy">${t('Maxfiylik siyosati')}</a> · <a href="#/terms">${t('Foydalanish shartlari')}</a></p>` };
  }
  if (key === 'cleaner') return { header: head('award', t('Tozalovchi profili'), t('Hududlar va hujjatlar')), body: html`<div class="card"><p>${t('Hududlar, tajriba, tavsif va hujjatlar alohida sahifada.')}</p><a class="btn" href="#/cleaner/profile">${t('Ochish')}</a></div>` };
  return { header: head('user', t('Profil'), t('Ism, telefon, til')), body: html`${profileForms.profile()}` };
}
inputs.pref = async (el) => {
  const form = el.closest('.set-form-lite');
  const body = { chat: form.querySelector('[data-key="chat"]').checked, offers: form.querySelector('[data-key="offers"]')?.checked ?? true };
  try { await put('/api/account/prefs', body); toast(t('Saqlandi')); } catch (e) { el.checked = !el.checked; throw e; }
};
inputs['theme-choice'] = (el) => { window.sjTheme.set(el.value); refresh(); };
inputs['lang-choice'] = (el) => { const sel = document.querySelector('#header .lang'); sel.value = el.value; return inputs['ui-lang'](sel); };
inputs.motion = (el) => { try { localStorage.setItem('sjMotion', el.checked ? 'on' : 'reduced'); } catch { /* private rejim */ } applyDisplayPrefs(); };
inputs.density = (el) => { try { localStorage.setItem('sjDensity', el.checked ? 'compact' : 'comfortable'); } catch { /* private rejim */ } applyDisplayPrefs(); };

async function account({ query }) {
  const cats = ACCOUNT_CATS(state.user.role), key = cats.some(([k]) => k === query.get('s')) ? query.get('s') : 'profile';
  const p = await accountPanel(key);
  return { title: t('Profil'), html: html`<h1>${t('Profil va sozlamalar')}</h1>${shell({ base: '/account', cats, current: key, header: p.header, body: p.body })}<button class="btn ghost block hide-l" data-act="logout">${icon('out', 18)} ${t('Chiqish')}</button>` };
}

export const settingsRoutes = [{ path: '/admin/settings', roles: ['admin'], render: adminSettings }, { path: '/account', roles: ['customer', 'cleaner', 'admin'], render: account }];
