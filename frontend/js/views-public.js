// Ommaviy sahifalar: bosh sahifa, xizmatlar, kirish, ro'yxatdan o'tish, parolni tiklash, buyurtma ustasi.
import { act, forms, inputs, refresh } from './bus.js';
import { ApiError, showErrors, HOME, WD, addDays, debounce, formData, fmtDate, fmtMin, get, go, html, icon, lang, loadCatalog, loadMe, loc, money, post, raw, state, stars, svcIcon, t, todayStr, toast, esc } from './core.js';
import { favButton, pwInput, pwRules, samePassword } from './views-shared.js';
import { home, servicePhoto } from './views-home.js';
import { photo } from './ui.js';
import { logo } from './logo.js';
import { getPasskey, passkeyError, passkeySupported } from './passkey.js';

const field = (label, input, hint) => html`<label class="field"><span>${label}</span>${input}${hint ? html`<small class="hint">${hint}</small>` : ''}</label>`;
const NEXT_ROLE = (u) => HOME[u.role] || '/';

forms.contact = async (form) => {
  await post('/api/contact', formData(form));
  form.reset();
  toast(t("Xabaringiz yuborildi. Tez orada bog'lanamiz"));
};

async function services() {
  const mine = state.user?.role === 'customer';
  const [cat, favs] = await Promise.all([loadCatalog(), mine ? get('/api/favorites') : { items: [] }]);
  const liked = new Set(favs.items);
  return {
    title: t('Xizmatlar'),
    html: html`<h1>${t('Xizmatlar va narxlar')}</h1><p class="muted">${t("Yakuniy narx xonalar soni, qo'shimcha xizmatlar va tumanga qarab buyurtma paytida hisoblanadi.")}</p>
    <div class="grid cards">${cat.services.map((s) => html`<div class="card svc">${mine ? favButton(s, liked.has(s.id)) : ''}<div class="svc-ic">${svcIcon(s)}</div><h3>${loc(s)}</h3><p>${loc(s, 'desc')}</p>
      <table class="mini"><tr><td>${t('Asosiy narx')}</td><td>${money(s.base_price)}</td></tr><tr><td>${t('Har bir xona')}</td><td>+ ${money(s.price_per_room)}</td></tr><tr><td>${t('Har bir hammom')}</td><td>+ ${money(s.price_per_bathroom)}</td></tr></table>
      <a class="btn" href="#/order?service=${s.id}">${t('Buyurtma berish')}</a></div>`)}</div>
    <h2>${t("Qo'shimcha xizmatlar")}</h2>
    <div class="card"><table class="mini">${cat.extras.map((e) => html`<tr><td>${loc(e)}</td><td>+ ${money(e.price)}</td></tr>`)}</table></div>
    <h2>${t('Tumanlar')}</h2><p class="chips">${cat.areas.map((a) => html`<span class="chip">${loc(a)}${a.surcharge ? html` <small>+${money(a.surcharge)}</small>` : ''}</span>`)}</p>`,
  };
}

// ---------- Kirish / ro'yxat / parol ----------
// Katta ekranda forma yonida SARANJOM haqida qisqa va rost gaplar
const POINTS = {
  customer: [['tag', t("Narx buyurtma berishdan oldin ko'rinadi")], ['shield', t("Tozalovchilar administrator tekshiruvidan o'tadi")], ['chat', t('Har bir buyurtmada tozalovchi bilan chat bor')]],
  cleaner: [['pin', t("O'zingiz tanlagan tumanlar va ish vaqti")], ['chart', t('Daromad va baholar statistikasi')], ['award', t('Daraja tizimi: Bronzadan Brilliantgacha')]],
};
/** Ikki ustunli kirish oynasi: chapda rasmli panel (telefonda ixcham sarlavha), o'ngda forma. */
async function authPage(inner, { role = 'customer', photos = ['home-bright', 'team'] } = {}) {
  const st = (await loadCatalog()).stats;
  const side = (r) => html`<h2 class="for-${r}">${r === 'customer' ? t('Uyingiz toza — vaqtingiz sizga') : t("Ish — o'zingiz tanlagan vaqtda va hududda")}</h2>
    <ul class="auth-points for-${r}">${POINTS[r].map(([ic, text]) => html`<li>${icon(ic, 18)}<span>${text}</span></li>`)}</ul>`;
  return html`<div class="auth-shell" data-role="${role}">
    <aside class="auth-side"><div class="auth-photo a">${photo(photos[0], '', { sizes: '(min-width: 900px) 46vw, 100vw', eager: true })}</div><div class="auth-photo b">${photo(photos[1], '', { sizes: '(min-width: 900px) 46vw, 100vw' })}</div>
      <div class="auth-over"><a href="#/" class="auth-logo" aria-label="SARANJOM">${logo(44)}<span>SARANJOM</span></a>
        <div class="auth-copy">${side('customer')}${side('cleaner')}
          <div class="auth-stats">${st.completed ? html`<span><b>${st.completed}</b> ${t('buyurtma bajarildi')}</span>` : ''}${st.rating ? html`<span><b>${st.rating} ★</b> ${t("o'rtacha baho")}</span>` : ''}${st.cleaners ? html`<span><b>${st.cleaners}</b> ${t('tozalovchi')}</span>` : ''}</div></div></div></aside>
    <div class="auth">${inner}</div></div>`;
}

// Kirish sahifasidagi tayyor demo hisoblar: ro'yxat serverdan keladi (/api/catalog → demo), izohlar tarjima qilinadi
const DEMO_HINT = {
  'malika@saranjom.uz': () => t('Tarix va hozirgi ish'), 'jasur@saranjom.uz': () => t('Xaritada kuzatish'), 'aziz@saranjom.uz': () => t('Rus tilidagi kabinet'),
  'elena@saranjom.uz': () => t("Onlayn to'lov va qaytarish"), 'john@saranjom.uz': () => t('Ingliz tilidagi kabinet'),
  'nodira@saranjom.uz': () => t('Ish jarayoni va suratlar'), 'sardor@saranjom.uz': () => t('Joylashuvni ulashish'), 'gulnora@saranjom.uz': () => t('Jadval va daromad'),
  'marina@saranjom.uz': () => t('Shartnoma imzolash'), 'dilnoza@saranjom.uz': () => t('Ariza tasdiqlanishini kutmoqda'), 'admin@saranjom.uz': () => t("Hamma bo'lim va sozlamalar"),
};
const DEMO_ROLES = [['customer', 'Mijoz'], ['cleaner', 'Tozalovchi'], ['admin', 'Administrator']];

function demoPicker(demo, selected) {
  const first = (selected && demo.accounts.find((a) => a.email === selected)?.role) || 'customer';
  return html`<section class="demo-pick" aria-label="${t('Sinov uchun tayyor hisoblar')}" data-password="${demo.password}">
    <header><span class="demo-tag">${t('demo')}</span><b>${t('Sinov uchun tayyor hisoblar')}</b></header>
    <div class="demo-tabs" role="tablist">${DEMO_ROLES.map(([r, label]) => html`<button type="button" role="tab" class="demo-tab" data-act="demo-tab" data-role="${r}" aria-selected="${r === first}">${t(label)}</button>`)}</div>
    ${DEMO_ROLES.map(([r]) => html`<div class="demo-list" role="tabpanel" data-role="${r}" ${r === first ? '' : 'hidden'}>${demo.accounts.filter((a) => a.role === r).map((a) => html`
      <button type="button" class="demo-acc" data-act="demo-fill" data-email="${a.email}" data-name="${a.name}"><span class="demo-ava" aria-hidden="true">${a.name[0]}</span><span><b>${a.name}</b><small>${DEMO_HINT[a.email]?.() || a.email}</small></span></button>`)}</div>`)}
    <p class="demo-status" role="status" aria-live="polite">${t("Hisobni tanlang: email va parol o'zi yoziladi")}</p>
    <p class="demo-foot"><span>${t('Parol hammasiga bir xil')}: <code>${demo.password}</code></span><a class="more" href="#/demo">${t("Sayt qanday ishlaydi")} →</a></p></section>`;
}

async function login({ query }) {
  const cat = await loadCatalog();
  const demo = cat.demo || null;
  const preset = demo ? query.get('demo') : null;                     // qo'llanmadagi "Kirish" tugmasi: maydonlarni to'ldirib beradi
  const passkey = passkeySupported() ? html`<button type="button" class="btn passkey ${demo ? '' : 'lg'}" data-act="passkey-login">${icon('key')} ${t('Passkey bilan kirish')}</button>
        <small class="hint center">${t('Barmoq izi, yuz yoki qurilma PIN kodi')}</small>` : '';
  return {
    title: t('Kirish'),
    mount: (root) => {
      const form = root.querySelector('form[data-form="login"]');
      const btn = preset && root.querySelector(`.demo-acc[data-email="${CSS.escape(preset)}"]`);
      if (btn) { fillDemo(btn, false); form.querySelector('button[type="submit"]').focus(); }
    },
    html: await authPage(html`<form data-form="login" class="form">
      <div><h1>${t('Kirish')}</h1><p class="muted">${t('Hisobingizga kiring va buyurtmalaringizni boshqaring')}</p></div>
      ${demo ? demoPicker(demo, preset) : html`${passkey}${passkey ? html`<div class="or"><span>${t('yoki parol bilan')}</span></div>` : ''}`}
      ${field(t('Email yoki telefon'), html`<input name="login" required autocomplete="username" placeholder="email@example.com / +998 90 123 45 67">`)}
      ${field(t('Parol'), pwInput('password', 'current-password'))}
      <div class="row between wrap"><label class="check"><input type="checkbox" name="remember" checked> <span>${t('Meni eslab qol')}</span></label><a class="more" href="#/forgot">${t('Parolni unutdingizmi?')}</a></div>
      <p class="form-err" role="alert" hidden></p>
      <button class="btn lg" type="submit">${t('Kirish')}</button>
      ${demo && passkey ? html`<div class="or"><span>${t('yoki')}</span></div>${passkey}` : ''}
      <p class="center">${t("Akkauntingiz yo'qmi?")} <a href="#/register">${t("Ro'yxatdan o'tish")}</a></p>
      <p class="secure-note">${icon('lock', 15)} ${t("Parollar xeshlanadi. Barmoq izi yoki yuz (passkey) bilan parolsiz kirish mumkin.")}</p>
    </form>`),
  };
}
async function afterAuth() {
  await loadMe();
  const next = sessionStorage.getItem('next');
  sessionStorage.removeItem('next');
  go(next ? next.slice(1) : NEXT_ROLE(state.user));
  refresh();
}
forms.login = async (form) => { await post('/api/auth/login', formData(form)); await afterAuth(); };
act['passkey-login'] = async (el) => {
  const form = el.closest('form');
  el.disabled = true;
  try {
    const start = await post('/api/auth/passkey/options', {});
    const credential = await getPasskey(start.options);
    await post('/api/auth/passkey/verify', { challenge_id: start.challenge_id, credential, remember: form.elements.remember.checked });
    await afterAuth();
  } catch (e) {
    if (e instanceof ApiError) showErrors(form, e);
    else toast(passkeyError(e), 'bad');
  } finally { el.disabled = false; }
};
/** Tanlangan demo hisobning email va parolini maydonlarga yozadi; «Kirish» tugmasiga e'tibor tortadi. */
function fillDemo(el, announce = true) {
  const form = document.querySelector('form[data-form="login"]');
  const pick = el.closest('.demo-pick');
  form.elements.login.value = el.dataset.email;
  form.elements.password.value = pick.dataset.password;
  pick.querySelectorAll('.demo-acc').forEach((b) => b.classList.toggle('on', b === el));
  pick.querySelector('.demo-status').textContent = t('{name} tanlandi. Endi «Kirish» tugmasini bosing', { name: el.dataset.name });
  if (announce) {
    const submit = form.querySelector('button[type="submit"]');
    submit.classList.remove('nudge'); void submit.offsetWidth; submit.classList.add('nudge');          // tugmaga e'tibor tortiladi
    submit.focus({ preventScroll: false });
  }
}
act['demo-fill'] = (el) => fillDemo(el);
act['demo-tab'] = (el) => {
  const pick = el.closest('.demo-pick');
  pick.querySelectorAll('.demo-tab').forEach((b) => b.setAttribute('aria-selected', String(b === el)));
  pick.querySelectorAll('.demo-list').forEach((l) => { l.hidden = l.dataset.role !== el.dataset.role; });
};

async function register({ query }) {
  const role = query.get('role') === 'cleaner' ? 'cleaner' : 'customer';
  return {
    title: t("Ro'yxatdan o'tish"),
    html: await authPage(html`<form data-form="register" class="form">
      <div><h1>${t("Ro'yxatdan o'tish")}</h1><p class="muted">${t("Bir necha daqiqada hisob yarating")}</p></div>
      <fieldset class="role-pick"><legend class="sr-only">${t('Rol')}</legend>
        <label class="role-card"><input type="radio" name="role" value="customer" data-change="reg-role" ${role === 'customer' ? 'checked' : ''}><span>${icon('home', 24)}<b>${t('Men mijozman')}</b><small>${t('Uyimni toza qildirmoqchiman')}</small></span></label>
        <label class="role-card"><input type="radio" name="role" value="cleaner" data-change="reg-role" ${role === 'cleaner' ? 'checked' : ''}><span>${icon('bolt', 24)}<b>${t('Men tozalovchiman')}</b><small>${t('Tozalash bilan daromad qilmoqchiman')}</small></span></label></fieldset>
      <p class="info-box for-cleaner">${t("Ro'yxatdan keyin hujjatlaringizni yuklaysiz, administrator ko'rib chiqib tasdiqlaydi.")}</p>
      <div class="auth-group"><h3>${t("Shaxsiy ma'lumotlar")}</h3>
        ${field(t('Ism va familiya'), html`<input name="full_name" required minlength="2" maxlength="80" autocomplete="name">`)}
        ${field('Email', html`<input name="email" type="email" required autocomplete="email" data-change="signup-email">`)}
        ${field(t('Telefon'), html`<input name="phone" type="tel" autocomplete="tel" placeholder="+998 90 123 45 67">`, t('Telefon bilan ham kirish mumkin'))}</div>
      <div class="auth-group"><h3>${t('Xavfsizlik')}</h3>
        ${field(t('Parol'), pwInput('password', 'new-password', { min: true, meter: true }))}${pwRules()}
        ${field(t('Parolni takrorlang'), pwInput('password2', 'new-password'))}</div>
      <label class="check"><input type="checkbox" name="accept_terms" required> <span>${t('Men')} <a href="#/terms" target="_blank">${t('foydalanish shartlari')}</a>${t('ga roziman')}</span></label>
      <div class="verify" hidden><p class="info-box" role="status"></p>
        ${field(t('Kod (6 raqam)'), html`<input name="code" inputmode="numeric" pattern="\\d{6}" maxlength="6" autocomplete="one-time-code" disabled>`)}
        <button type="button" class="btn ghost sm" data-act="signup-resend">${t('Kodni qayta yuborish')}</button></div>
      <p class="form-err" role="alert" hidden></p>
      <button class="btn lg" type="submit">${t("Ro'yxatdan o'tish")}</button>
      <p class="center">${t('Akkauntingiz bormi?')} <a href="#/login">${t('Kirish')}</a></p>
    </form>`, { role, photos: ['home-bright', 'team'] }),
  };
}
inputs['reg-role'] = (el) => { el.closest('.auth-shell').dataset.role = el.value; };
// Email kodi qadami: server `verify` qaytarsa ochiladi, email o'zgarsa yopiladi
function setVerify(form, reply) {
  const box = form.querySelector('.verify');
  const code = form.elements.code;
  box.hidden = !reply;
  code.disabled = !reply;
  code.required = !!reply;
  form.querySelector('[type="submit"]').textContent = reply ? t('Tasdiqlash va yakunlash') : t("Ro'yxatdan o'tish");
  if (!reply) { code.value = ''; return; }
  box.querySelector('.info-box').textContent = reply.dev_code ? `${t('Email sozlanmagan (sinov rejimi). Kodingiz')}: ${reply.dev_code}` : t('Tasdiqlash kodi {email} manziliga yuborildi', { email: form.elements.email.value });
  code.focus();
}
inputs['signup-email'] = (el) => { if (!el.form.querySelector('.verify').hidden) setVerify(el.form, null); };
function signupBody(form) {
  const d = formData(form);
  samePassword(d.password, d.password2, 'password2');
  delete d.password2;
  d.lang = lang;
  if (!d.phone) delete d.phone;
  if (!d.code) delete d.code;
  return d;
}
forms.register = async (form) => {
  const r = await post('/api/auth/register', signupBody(form));
  if (r.verify) return setVerify(form, r);
  toast(t('Xush kelibsiz!'));
  await afterAuth();
};
act['signup-resend'] = async (el) => {
  const form = el.closest('form');
  try {
    const d = signupBody(form);
    delete d.code;
    setVerify(form, await post('/api/auth/register', d));
  } catch (e) { if (!(e instanceof ApiError)) throw e; showErrors(form, e); }
};

async function forgot() {
  return {
    title: t('Parolni tiklash'),
    html: await authPage(html`<div class="form" id="forgot-box">
      <form data-form="forgot" class="form"><h1>${t('Parolni tiklash')}</h1><p class="muted">${t("Emailingizni kiriting — 6 xonali kod yuboramiz.")}</p>
      ${field('Email', html`<input name="email" type="email" required autocomplete="email">`)}<p class="form-err" role="alert" hidden></p><button class="btn lg" type="submit">${t('Kod yuborish')}</button></form>
      <form data-form="reset" class="form" hidden><h1>${t('Yangi parol')}</h1><p class="muted" id="reset-note" role="status"></p>
      <input type="hidden" name="email">
      ${field(t('Kod (6 raqam)'), html`<input name="code" inputmode="numeric" pattern="\\d{6}" maxlength="6" required autocomplete="one-time-code">`)}
      ${field(t('Yangi parol'), pwInput('password', 'new-password', { min: true, meter: true }))}${pwRules()}
      ${field(t('Parolni takrorlang'), pwInput('password2', 'new-password'))}
      <p class="form-err" role="alert" hidden></p><button class="btn lg" type="submit">${t("Parolni o'zgartirish")}</button></form>
      <p class="center"><a href="#/login">${t('Kirishga qaytish')}</a></p></div>`, { photos: ['home-window', 'home-bright'] }),
  };
}
forms.forgot = async (form) => {
  const d = formData(form);
  const r = await post('/api/auth/forgot', d);
  const box = document.getElementById('forgot-box');
  const reset = box.querySelector('[data-form="reset"]');
  form.hidden = true; reset.hidden = false;
  reset.elements.email.value = d.email;
  box.querySelector('#reset-note').textContent = r.dev_code ? `${t('Email sozlanmagan (sinov rejimi). Kodingiz')}: ${r.dev_code}` : t('Agar bu email ro\'yxatdan o\'tgan bo\'lsa, kod yuborildi.');
};
forms.reset = async (form) => {
  const d = formData(form);
  samePassword(d.password, d.password2, 'password2');
  delete d.password2;
  await post('/api/auth/reset', d);
  toast(t("Parol o'zgartirildi. Endi kiring"));
  go('/login');
};

// ---------- Buyurtma ustasi ----------
const wiz = JSON.parse(sessionStorage.getItem('wiz') || 'null') || { step: 1, service_id: null, rooms: 2, bathrooms: 1, extras: [], area_id: null, date: '', time: '', address_id: null, payment_method: 'cash', note: '' };
const saveWiz = () => sessionStorage.setItem('wiz', JSON.stringify(wiz));
let quote = null;

async function loadQuote() {
  if (!wiz.service_id || !wiz.area_id) { quote = null; return; }
  try { quote = await post('/api/quote', { service_id: wiz.service_id, area_id: wiz.area_id, rooms: wiz.rooms, bathrooms: wiz.bathrooms, extras: wiz.extras }); } catch { quote = null; }
}
function slots(cat) {
  const b = cat.settings.booking, out = [];
  for (let h = b.work_start; h <= b.work_end - 1; h++) for (const m of ['00', '30']) { if (h === b.work_end - 1 && m === '30') continue; out.push(`${String(h).padStart(2, '0')}:${m}`); }
  return out;
}
const LINE = { base: 'Asosiy narx', rooms: 'Xonalar', bathrooms: 'Hammomlar', extra: "Qo'shimcha", area: 'Tuman uchun qo\'shimcha' };
export const quoteTable = (q, extras = []) => html`<table class="mini sum">${q.lines.map((l) => html`<tr><td>${l.code === 'extra' ? (extras.find((e) => e.slug === l.ref) ? loc(extras.find((e) => e.slug === l.ref)) : t(LINE.extra)) : t(LINE[l.code])}</td><td>${money(l.amount)}</td></tr>`)}<tr class="total"><td>${t('Jami')}</td><td>${money(q.total)}</td></tr></table>`;

async function order({ query }) {
  const cat = await loadCatalog();
  if (query.get('service')) {
    wiz.service_id = +query.get('service'); wiz.step = 2;
    const num = (k, lo, hi) => { const n = +query.get(k); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };
    wiz.rooms = num('rooms', cat.limits.min_rooms, cat.limits.max_rooms) ?? wiz.rooms;
    wiz.bathrooms = num('baths', cat.limits.min_bathrooms, cat.limits.max_bathrooms) ?? wiz.bathrooms;
    const area = cat.areas.find((a) => a.id === +query.get('area'));
    if (area) wiz.area_id = area.id;
    const ex = (query.get('extras') || '').split(',').filter((slug) => cat.extras.some((e) => e.slug === slug));
    if (query.has('extras')) wiz.extras = ex;
    saveWiz();
  }
  if (!wiz.area_id) wiz.area_id = cat.areas[0]?.id;
  if (state.user?.role === 'cleaner' || state.user?.role === 'admin') return { html: html`<div class="empty"><h2>${t('Buyurtmani faqat mijoz akkaunti bera oladi')}</h2></div>` };
  const addresses = state.user ? (await get('/api/addresses')).items : [];
  await loadQuote();
  return { title: t('Buyurtma'), html: html`<h1>${t('Buyurtma berish')}</h1><div id="wiz">${wizardHtml(cat, addresses)}</div>`, mount: () => { window.__wizAddr = addresses; } };
}

function stepsBar() {
  const names = [t('Xizmat'), t('Tafsilotlar'), t('Vaqt va manzil'), t('Tasdiqlash')];
  return html`<ol class="stepper" aria-label="${t('Buyurtma bosqichlari')}">${names.map((n, i) => html`<li class="${wiz.step === i + 1 ? 'on' : wiz.step > i + 1 ? 'done' : ''}" ${wiz.step === i + 1 ? raw('aria-current="step"') : ''}><span>${wiz.step > i + 1 ? icon('check', 14) : i + 1}</span>${n}</li>`)}</ol>`;
}
function summary(cat) {
  const s = cat.services.find((x) => x.id === wiz.service_id);
  const picked = cat.extras.filter((e) => wiz.extras.includes(e.slug));
  return html`<aside class="card sticky wiz-sum"><div class="wiz-sum-img">${photo(s ? servicePhoto(s) : 'home-bright', '', { sizes: '320px' })}</div><h3>${t('Buyurtma')}</h3>
    ${s ? html`<p><b>${loc(s)}</b><br><small>${wiz.rooms} ${t('xona')}, ${wiz.bathrooms} ${t('hammom')}${picked.length ? ` · ${picked.length} ${t('qo\'shimcha')}` : ''}</small></p>` : html`<p class="muted">${t('Xizmatni tanlang')}</p>`}
    ${quote ? html`<div class="sum-total"><span>${t('Jami')}</span><b>${money(quote.total)}</b></div>${quoteTable(quote, cat.extras)}<p class="muted sum-time">${icon('clock', 15)} ${t('Taxminiy davomiyligi')}: ${fmtMin(quote.duration_min)}</p><p class="sum-lock">${icon('lock', 14)} ${t("Narx buyurtma berilgach o'zgarmaydi")}</p>` : ''}</aside>`;
}
function wizardHtml(cat, addresses) {
  const body = { 1: stepServices, 2: stepDetails, 3: stepWhen, 4: stepConfirm }[wiz.step](cat, addresses);
  return html`${stepsBar()}<div class="wiz-grid"><div class="wiz-body">${body}</div>${summary(cat)}</div>`;
}
const stepServices = (cat) => html`<h2 class="first">${t('Qaysi xizmat kerak?')}</h2><div class="grid svc-pick">${cat.services.map((s) => html`<button type="button" data-tilt="5" class="svc2 pick ${wiz.service_id === s.id ? 'on' : ''}" data-act="wiz-service" data-id="${s.id}" aria-pressed="${wiz.service_id === s.id}">
  <div class="svc2-img">${photo(servicePhoto(s), '', { sizes: '(min-width: 900px) 24vw, 92vw' })}<span class="svc2-ic">${icon('clock', 14)} ${fmtMin(s.base_minutes + s.minutes_per_room + s.minutes_per_bathroom)}</span><span class="pick-mark">${icon('check', 18)}</span></div>
  <div class="svc2-body"><h3>${loc(s)}</h3><p>${loc(s, 'desc')}</p><div class="svc2-foot"><span class="price">${t('{price}dan', { price: money(s.base_price) })}</span></div></div></button>`)}</div>`;
const counter = (name, label, val, min, max, ic) => html`<div class="counter2"><span class="ic-bub">${icon(ic, 22)}</span><span class="grow"><b>${label}</b></span><div class="step2"><button type="button" class="step2-b" data-act="wiz-count" data-name="${name}" data-d="-1" aria-label="${t('Kamaytirish')}" ${val <= min ? 'disabled' : ''}>−</button><output aria-live="polite">${val}</output><button type="button" class="step2-b" data-act="wiz-count" data-name="${name}" data-d="1" aria-label="${t("Ko'paytirish")}" ${val >= max ? 'disabled' : ''}>+</button></div></div>`;
const stepDetails = (cat) => html`<h2 class="first">${t('Uy hajmi va qo\'shimcha xizmatlar')}</h2><div class="card">
  ${counter('rooms', t('Xonalar soni'), wiz.rooms, cat.limits.min_rooms, cat.limits.max_rooms, 'home')}${counter('bathrooms', t('Hammomlar soni'), wiz.bathrooms, cat.limits.min_bathrooms, cat.limits.max_bathrooms, 'bath')}
  ${field(t('Tuman'), html`<select data-change="wiz-area">${cat.areas.map((a) => html`<option value="${a.id}" ${a.id === wiz.area_id ? 'selected' : ''}>${loc(a)}${a.surcharge ? ` (+${money(a.surcharge)})` : ''}</option>`)}</select>`)}</div>
  <h3>${t("Qo'shimcha xizmatlar")}</h3>
  <div class="xgrid">${cat.extras.map((e) => html`<label class="xcard"><input type="checkbox" data-change="wiz-extra" value="${e.slug}" ${wiz.extras.includes(e.slug) ? 'checked' : ''}><span class="xin"><span class="xbox">${icon('check', 14)}</span><span class="grow">${loc(e)}<small>${fmtMin(e.minutes)}</small></span><b>+${money(e.price)}</b></span></label>`)}</div>
  <div class="row between wiz-nav"><button class="btn ghost" data-act="wiz-step" data-step="1">${t('Orqaga')}</button><button class="btn" data-act="wiz-step" data-step="3">${t('Davom etish')}</button></div>`;

/** Boshlanish vaqti hozirdan kamida min_lead_hours keyin bo'lishi kerak (server ham shuni tekshiradi). Toshkent vaqti. */
const slotOpen = (date, time, lead) => {
  if (date !== todayStr()) return true;
  const tk = new Date(Date.now() + 5 * 3600000 + lead * 3600000), [h, m] = time.split(':').map(Number);
  return h * 60 + m >= tk.getUTCHours() * 60 + tk.getUTCMinutes();
};
const dayChip = (iso) => { const [y, m, d] = iso.split('-').map(Number); return html`<button type="button" class="day-chip" data-act="wiz-date" data-date="${iso}" aria-pressed="${wiz.date === iso}"><small>${WD[lang][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}</small><b>${d}</b><small>${String(m).padStart(2, '0')}</small></button>`; };
function stepWhen(cat, addresses) {
  const b = cat.settings.booking, sl = slots(cat), min = todayStr();
  const mine = addresses.filter((a) => a.area_id === wiz.area_id);
  const area = cat.areas.find((a) => a.id === wiz.area_id);
  if (!state.user) return html`<h2 class="first">${t('Davom etish uchun kiring')}</h2><div class="card"><p>${t("Buyurtmani rasmiylashtirish uchun akkaunt kerak. Tanlovlaringiz saqlanadi.")}</p><div class="row gap"><a class="btn" href="#/login" data-act="wiz-login">${t('Kirish')}</a><a class="btn ghost" href="#/register" data-act="wiz-login">${t("Ro'yxatdan o'tish")}</a></div></div><button class="btn ghost" data-act="wiz-step" data-step="2">${t('Orqaga')}</button>`;
  const days = Array.from({ length: Math.min(10, b.max_days_ahead + 1) }, (_, i) => addDays(i));
  return html`<h2 class="first">${t('Qachon va qayerda?')}</h2><div class="card">
    <h3>${t('Sana')}</h3><div class="day-strip" role="group" aria-label="${t('Sana')}">${days.map(dayChip)}</div>
    <label class="field other-date"><span>${t('Boshqa sana')}</span><input type="date" name="date" min="${min}" max="${addDays(b.max_days_ahead)}" value="${wiz.date}" data-change="wiz-date"></label>
    <h3>${t('Vaqt')}</h3>
    <div class="slots" role="group" aria-label="${t('Vaqt')}">${sl.map((x) => html`<button type="button" class="slot" data-act="wiz-time" data-time="${x}" aria-pressed="${wiz.time === x}" ${wiz.date && !slotOpen(wiz.date, x, b.min_lead_hours) ? 'disabled' : ''}>${x}</button>`)}</div>
    <p class="muted">${t('Ish vaqti')}: ${b.work_start}:00 – ${b.work_end}:00. ${t('Buyurtma kamida {n} soat oldin beriladi', { n: b.min_lead_hours })}.</p></div>
  <div class="card"><h3>${t('Manzil')} <small class="muted inl">(${loc(area)})</small></h3>
    ${mine.length ? html`<div class="addr-list">${mine.map((a) => html`<label class="check ex"><input type="radio" name="addr" data-change="wiz-addr" value="${a.id}" ${wiz.address_id === a.id ? 'checked' : ''}> <span><b>${a.label}</b> — ${a.street}${a.apartment ? ', ' + a.apartment : ''}</span></label>`)}</div>` : html`<p class="muted">${t("Bu tumanda saqlangan manzil yo'q. Yangisini qo'shing.")}</p>`}
    <details ${mine.length ? '' : 'open'}><summary>${t("Yangi manzil qo'shish")}</summary>
      <form data-form="wiz-addr-new" class="form">${field(t('Nomi'), html`<input name="label" required maxlength="40" placeholder="${t('Uy')}">`)}${field(t("Ko'cha va uy"), html`<input name="street" required minlength="3" maxlength="160">`)}
      <div class="two">${field(t('Xonadon / ofis'), html`<input name="apartment" maxlength="40">`)}${field(t("Qo'shimcha (domofon, qavat)"), html`<input name="notes" maxlength="300">`)}</div>
      <p class="form-err" hidden></p><button class="btn sm" type="submit">${t('Saqlash')}</button></form></details>
    ${field(t("Tozalovchiga izoh"), html`<textarea data-input="wiz-note" maxlength="500" rows="2">${wiz.note}</textarea>`)}</div>
  <div class="card"><h3>${t("To'lov usuli")}</h3><div class="pay-grid">
    <label class="role-card"><input type="radio" name="pay" data-change="wiz-pay" value="cash" ${wiz.payment_method === 'cash' ? 'checked' : ''}><span>${icon('cash', 24)}<b>${t('Naqd')}</b><small>${t('Ish tugagach tozalovchiga')}</small></span></label>
    ${cat.payments.test_card ? html`<label class="role-card"><input type="radio" name="pay" data-change="wiz-pay" value="test_card" ${wiz.payment_method === 'test_card' ? 'checked' : ''}><span>${icon('lock', 24)}<b>${t('Sinov karta')}</b><small>${t('Demo rejim')}</small></span></label>` : ''}</div></div>
    <div class="row between wiz-nav"><button class="btn ghost" data-act="wiz-step" data-step="2">${t('Orqaga')}</button><button class="btn" data-act="wiz-step" data-step="4">${t('Davom etish')}</button></div>`;
}
function stepConfirm(cat, addresses) {
  const a = addresses.find((x) => x.id === wiz.address_id), s = cat.services.find((x) => x.id === wiz.service_id);
  const next = [['search', t("Hudud tozalovchilariga taklif yuboriladi")], ['user', t('Birinchi qabul qilgan tozalovchi biriktiriladi')], ['chat', t('Chat ochiladi, jarayonni jonli kuzatasiz')]];
  return html`<h2 class="first">${t('Buyurtmani tekshiring')}</h2><div class="card"><table class="mini">
    <tr><td>${t('Xizmat')}</td><td>${loc(s)}</td></tr><tr><td>${t('Vaqt')}</td><td>${fmtDate(`${wiz.date} ${wiz.time}`)}</td></tr>
    <tr><td>${t('Manzil')}</td><td>${a ? `${a.street}${a.apartment ? ', ' + a.apartment : ''}` : '—'}</td></tr>
    <tr><td>${t("To'lov")}</td><td>${wiz.payment_method === 'cash' ? t('Naqd') : t('Sinov karta')}</td></tr>${wiz.note ? html`<tr><td>${t('Izoh')}</td><td>${wiz.note}</td></tr>` : ''}</table></div>
    <p class="muted offer-note">${t('Buyurtma berish orqali siz')} <a href="#/terms" target="_blank">${t('xizmat shartlariga (oferta)')}</a> ${t("rozilik bildirasiz; shartnoma avtomatik tuziladi.")}</p>
    <div class="card"><h3>${t('Keyin nima bo\'ladi?')}</h3><ol class="next-steps">${next.map(([ic, text]) => html`<li><span class="ic-bub sm">${icon(ic, 18)}</span><span>${text}</span></li>`)}</ol></div>
    <div class="row between wiz-nav"><button class="btn ghost" data-act="wiz-step" data-step="3">${t('Orqaga')}</button><button class="btn lg" data-act="wiz-submit" data-once="1">${t('Buyurtma berish')} · ${quote ? money(quote.total) : ''}</button></div>`;
}
async function redraw() {
  saveWiz();
  const cat = await loadCatalog();
  const addresses = state.user ? (await get('/api/addresses')).items : [];
  await loadQuote();
  const box = document.getElementById('wiz');
  if (box) box.innerHTML = wizardHtml(cat, addresses).s;
}
const quoteLater = debounce(redraw, 150);
act['wiz-service'] = async (el) => { wiz.service_id = +el.dataset.id; wiz.step = 2; await redraw(); window.scrollTo(0, 0); };
act['wiz-count'] = async (el) => { wiz[el.dataset.name] += +el.dataset.d; await redraw(); };
act['wiz-login'] = () => { saveWiz(); sessionStorage.setItem('next', '#/order'); };
inputs['wiz-area'] = async (el) => { wiz.area_id = +el.value; wiz.address_id = null; await redraw(); };
inputs['wiz-extra'] = async (el) => { wiz.extras = el.checked ? [...new Set([...wiz.extras, el.value])] : wiz.extras.filter((x) => x !== el.value); await redraw(); };
const resetTime = (cat) => { if (wiz.time && wiz.date && !slotOpen(wiz.date, wiz.time, cat.settings.booking.min_lead_hours)) wiz.time = ''; };
inputs['wiz-date'] = async (el) => { wiz.date = el.value; resetTime(await loadCatalog()); await redraw(); };
act['wiz-date'] = async (el) => { wiz.date = el.dataset.date; resetTime(await loadCatalog()); await redraw(); };
act['wiz-time'] = async (el) => { wiz.time = el.dataset.time; await redraw(); };
inputs['wiz-addr'] = (el) => { wiz.address_id = +el.value; saveWiz(); };
inputs['wiz-pay'] = (el) => { wiz.payment_method = el.value; saveWiz(); };
inputs['wiz-note'] = (el) => { wiz.note = el.value; saveWiz(); };
act['wiz-step'] = async (el) => {
  const to = +el.dataset.step;
  if (to > wiz.step) {
    if (to >= 3 && !wiz.service_id) return toast(t('Xizmatni tanlang'), 'bad');
    if (to === 4) {
      if (!wiz.date || !wiz.time) return toast(t('Sana va vaqtni tanlang'), 'bad');
      if (!wiz.address_id) return toast(t('Manzilni tanlang yoki yangisini qo\'shing'), 'bad');
    }
  }
  wiz.step = to; await redraw(); window.scrollTo(0, 0);
};
forms['wiz-addr-new'] = async (form) => {
  const d = formData(form);
  if (!d.apartment) delete d.apartment; if (!d.notes) delete d.notes;
  const r = await post('/api/addresses', { ...d, area_id: wiz.area_id });
  wiz.address_id = r.item.id; await redraw();
};
act['wiz-submit'] = async () => {
  const key = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, '').slice(0, 32);
  try {
    const r = await post('/api/bookings', { service_id: wiz.service_id, address_id: wiz.address_id, rooms: wiz.rooms, bathrooms: wiz.bathrooms, extras: wiz.extras,
      date: wiz.date, time: wiz.time, payment_method: wiz.payment_method, note: wiz.note || undefined, expected_total: quote?.total, idempotency_key: key });
    Object.assign(wiz, { step: 1, service_id: null, extras: [], date: '', time: '', address_id: null, note: '' }); saveWiz();
    toast(t('Buyurtma yuborildi!'));
    go(`/customer/bookings/${r.booking.id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) await redraw();
    throw e;
  }
};

export const publicRoutes = [
  { path: '/', render: home },
  { path: '/services', render: services },
  { path: '/login', render: login, guest: true },
  { path: '/register', render: register, guest: true },
  { path: '/forgot', render: forgot, guest: true },
  { path: '/order', render: order },
];
