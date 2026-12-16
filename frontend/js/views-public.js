// Ommaviy sahifalar: bosh sahifa, xizmatlar, kirish, ro'yxatdan o'tish, parolni tiklash, buyurtma ustasi.
import { act, forms, inputs, refresh } from './bus.js';
import { ApiError, HOME, addDays, debounce, formData, fmtDate, fmtMin, get, go, html, icon, lang, loadCatalog, loadMe, loc, money, post, raw, state, stars, svcIcon, t, todayStr, toast, esc } from './core.js';

const field = (label, input, hint) => html`<label class="field"><span>${label}</span>${input}${hint ? html`<small class="hint">${hint}</small>` : ''}</label>`;
const NEXT_ROLE = (u) => HOME[u.role] || '/';

// ---------- Bosh sahifa ----------
async function home() {
  const [cat, cleaners, tms] = await Promise.all([loadCatalog(), get('/api/public/cleaners'), get('/api/public/testimonials')]);
  const c = cat.settings.contact;
  return {
    title: t('Uy tozalash xizmati'),
    html: html`
    <section class="hero">
      <div class="hero-text">
        <h1>${t('Uyingiz toza — vaqtingiz sizga')}</h1>
        <p>${t("Tekshirilgan tozalovchilar, aniq narx va qulay vaqt. Buyurtmani 2 daqiqada bering — qolganini biz hal qilamiz.")}</p>
        <div class="row gap wrap"><a class="btn lg" href="#/order">${t('Buyurtma berish')}</a><a class="btn ghost lg" href="#/services">${t('Xizmatlar va narxlar')}</a></div>
        <ul class="ticks"><li>${t("Narx oldindan ko'rinadi")}</li><li>${t("Tozalovchi ma'lumotlari tekshiriladi")}</li><li>${t("Naqd yoki karta bilan to'lov")}</li></ul>
      </div>
      <div class="hero-art" aria-hidden="true"><div class="bubble b1">🧽</div><div class="bubble b2">✨</div><div class="bubble b3">🧴</div><div class="bubble b4">🪟</div><div class="hero-card"><b>${cat.stats.completed}+</b><span>${t('bajarilgan buyurtma')}</span></div></div>
    </section>
    <section class="stats">
      <div><b>${cat.stats.cleaners}</b><span>${t('tozalovchi')}</span></div>
      <div><b>${cat.stats.completed}</b><span>${t('buyurtma bajarildi')}</span></div>
      <div><b>${cat.stats.rating ? cat.stats.rating + ' ★' : '—'}</b><span>${t("o'rtacha baho")}</span></div>
      <div><b>${cat.areas.length}</b><span>${t('tuman')}</span></div>
    </section>
    <section><h2>${t('Xizmatlar')}</h2>
      <div class="grid cards">${cat.services.map((s) => html`<a class="card svc" href="#/order?service=${s.id}"><div class="svc-ic">${svcIcon(s)}</div><h3>${loc(s)}</h3><p>${loc(s, 'desc')}</p><div class="price">${t('dan')} ${money(s.base_price + s.price_per_room + s.price_per_bathroom)}</div></a>`)}</div></section>
    <section id="how"><h2>${t('Qanday ishlaydi')}</h2>
      <div class="grid steps">
        <div class="step"><span>1</span><h3>${t('Xizmatni tanlang')}</h3><p>${t("Xona va hammomlar sonini kiriting — narx darhol hisoblanadi.")}</p></div>
        <div class="step"><span>2</span><h3>${t('Vaqt va manzil')}</h3><p>${t("Qulay sana, vaqt va manzilni belgilang.")}</p></div>
        <div class="step"><span>3</span><h3>${t('Tozalovchi keladi')}</h3><p>${t("Hududingizdagi tozalovchi buyurtmani qabul qiladi, chatda bog'lanasiz.")}</p></div>
        <div class="step"><span>4</span><h3>${t('Baholang')}</h3><p>${t("Ish tugagach tasdiqlang va baho qoldiring.")}</p></div>
      </div></section>
    ${cleaners.items.length ? html`<section><h2>${t('Bizning tozalovchilar')}</h2><div class="grid cards">${cleaners.items.map((p) => html`<div class="card"><div class="avatar big">${p.name[0]}</div><h3>${p.name}</h3><p class="muted">${t('Tajriba')}: ${p.experience_years} ${t('yil')} · ${p.completed} ${t('ish')}</p>${p.rating ? html`<div class="stars">${stars(p.rating)} <b>${p.rating}</b> <small>(${p.rating_count})</small></div>` : ''}${p.bio ? html`<p>${p.bio}</p>` : ''}</div>`)}</div></section>` : ''}
    ${tms.items.length ? html`<section><h2>${t('Mijozlar fikri')}</h2><div class="grid cards">${tms.items.map((r) => html`<blockquote class="card quote"><div class="stars">${stars(r.rating)}</div><p>“${r.comment}”</p><footer>— ${r.name}</footer></blockquote>`)}</div></section>` : ''}
    <section class="cta"><h2>${t('Tozalovchi bo\'lib ishlamoqchimisiz?')}</h2><p>${t("O'z jadvalingiz, o'z hududingiz. Ariza qoldiring — administrator ko'rib chiqadi.")}</p><a class="btn lg light" href="#/register?role=cleaner">${t('Ariza topshirish')}</a></section>
    <section id="contact" class="contact">
      <div><h2>${t('Aloqa')}</h2><p>${t('Savolingiz bormi? Yozing — tez javob beramiz.')}</p>
        <p>📞 <a href="tel:${esc(c.phone.replace(/\s/g, ''))}">${c.phone}</a></p><p>✉️ <a href="mailto:${esc(c.email)}">${c.email}</a></p>${c.telegram ? html`<p>💬 <a href="https://t.me/${esc(c.telegram)}" target="_blank" rel="noopener">@${c.telegram}</a></p>` : ''}</div>
      <form data-form="contact" class="card form">
        ${field(t('Ismingiz'), html`<input name="name" required minlength="2" maxlength="80" autocomplete="name">`)}
        ${field(t('Telefon yoki email'), html`<input name="contact" required minlength="3" maxlength="120">`)}
        ${field(t('Xabar'), html`<textarea name="message" required minlength="5" maxlength="1500" rows="4"></textarea>`)}
        <p class="form-err" hidden></p><button class="btn" type="submit">${t('Yuborish')}</button>
      </form>
    </section>
    <footer class="foot"><span>© SARANJOM</span><a href="#/terms">${t('Foydalanish shartlari')}</a></footer>`,
  };
}
forms.contact = async (form) => {
  await post('/api/contact', formData(form));
  form.reset();
  toast(t("Xabaringiz yuborildi. Tez orada bog'lanamiz"));
};

async function services() {
  const cat = await loadCatalog();
  return {
    title: t('Xizmatlar'),
    html: html`<h1>${t('Xizmatlar va narxlar')}</h1><p class="muted">${t("Yakuniy narx xonalar soni, qo'shimcha xizmatlar va tumanga qarab buyurtma paytida hisoblanadi.")}</p>
    <div class="grid cards">${cat.services.map((s) => html`<div class="card svc"><div class="svc-ic">${svcIcon(s)}</div><h3>${loc(s)}</h3><p>${loc(s, 'desc')}</p>
      <table class="mini"><tr><td>${t('Asosiy narx')}</td><td>${money(s.base_price)}</td></tr><tr><td>${t('Har bir xona')}</td><td>+ ${money(s.price_per_room)}</td></tr><tr><td>${t('Har bir hammom')}</td><td>+ ${money(s.price_per_bathroom)}</td></tr></table>
      <a class="btn" href="#/order?service=${s.id}">${t('Buyurtma berish')}</a></div>`)}</div>
    <h2>${t("Qo'shimcha xizmatlar")}</h2>
    <div class="card"><table class="mini">${cat.extras.map((e) => html`<tr><td>${loc(e)}</td><td>+ ${money(e.price)}</td></tr>`)}</table></div>
    <h2>${t('Tumanlar')}</h2><p class="chips">${cat.areas.map((a) => html`<span class="chip">${loc(a)}${a.surcharge ? html` <small>+${money(a.surcharge)}</small>` : ''}</span>`)}</p>`,
  };
}

// ---------- Kirish / ro'yxat / parol ----------
async function login() {
  const cat = await loadCatalog();
  return {
    title: t('Kirish'),
    html: html`<div class="auth"><form data-form="login" class="card form">
      <h1>${t('Kirish')}</h1>
      ${field(t('Email yoki telefon'), html`<input name="login" required autocomplete="username" placeholder="email@example.com / +998 90 123 45 67">`)}
      ${field(t('Parol'), html`<input name="password" type="password" required autocomplete="current-password">`)}
      <p class="form-err" hidden></p>
      <button class="btn lg" type="submit">${t('Kirish')}</button>
      <p class="center"><a href="#/forgot">${t('Parolni unutdingizmi?')}</a></p>
      <p class="center">${t("Akkauntingiz yo'qmi?")} <a href="#/register">${t("Ro'yxatdan o'tish")}</a></p>
    </form>
    ${cat.demo ? html`<div class="card demo"><h3>${t('Sinov uchun tayyor hisoblar')}</h3><p class="muted">${t("Parol hammasiga bir xil: Saranjom-2026")}</p>
      ${[['malika@saranjom.uz', 'Mijoz'], ['nodira@saranjom.uz', 'Tozalovchi'], ['admin@saranjom.uz', 'Administrator']].map(([e, r]) => html`<button class="btn ghost block" data-act="demo-login" data-email="${e}">${t(r)} · ${e}</button>`)}</div>` : ''}</div>`,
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
act['demo-login'] = async (el) => { await post('/api/auth/login', { login: el.dataset.email, password: 'Saranjom-2026' }); await afterAuth(); };

function register({ query }) {
  const role = query.get('role') === 'cleaner' ? 'cleaner' : 'customer';
  return {
    title: t("Ro'yxatdan o'tish"),
    html: html`<div class="auth"><form data-form="register" class="card form">
      <h1>${t("Ro'yxatdan o'tish")}</h1>
      <div class="seg" role="radiogroup">
        <label><input type="radio" name="role" value="customer" ${role === 'customer' ? 'checked' : ''}><span>${t('Men mijozman')}</span></label>
        <label><input type="radio" name="role" value="cleaner" ${role === 'cleaner' ? 'checked' : ''}><span>${t('Men tozalovchiman')}</span></label>
      </div>
      ${field(t('Ism va familiya'), html`<input name="full_name" required minlength="2" maxlength="80" autocomplete="name">`)}
      ${field('Email', html`<input name="email" type="email" required autocomplete="email">`)}
      ${field(t('Telefon'), html`<input name="phone" type="tel" autocomplete="tel" placeholder="+998 90 123 45 67">`, t('Telefon bilan ham kirish mumkin'))}
      ${field(t('Parol'), html`<input name="password" type="password" required minlength="8" autocomplete="new-password">`, t('Kamida 8 ta belgi: katta harf, kichik harf va raqam'))}
      <label class="check"><input type="checkbox" name="accept_terms" required> <span>${t('Men')} <a href="#/terms" target="_blank">${t('foydalanish shartlari')}</a>${t('ga roziman')}</span></label>
      <p class="form-err" hidden></p>
      <button class="btn lg" type="submit">${t("Ro'yxatdan o'tish")}</button>
      <p class="center">${t('Akkauntingiz bormi?')} <a href="#/login">${t('Kirish')}</a></p>
    </form></div>`,
  };
}
forms.register = async (form) => {
  const d = formData(form);
  d.lang = lang;
  if (!d.phone) delete d.phone;
  await post('/api/auth/register', d);
  toast(t('Xush kelibsiz!'));
  await afterAuth();
};

function forgot() {
  return {
    title: t('Parolni tiklash'),
    html: html`<div class="auth"><div class="card form" id="forgot-box">
      <form data-form="forgot"><h1>${t('Parolni tiklash')}</h1><p class="muted">${t("Emailingizni kiriting — 6 xonali kod yuboramiz.")}</p>
      ${field('Email', html`<input name="email" type="email" required autocomplete="email">`)}<p class="form-err" hidden></p><button class="btn lg" type="submit">${t('Kod yuborish')}</button></form>
      <form data-form="reset" hidden><h1>${t('Yangi parol')}</h1><p class="muted" id="reset-note"></p>
      <input type="hidden" name="email">
      ${field(t('Kod (6 raqam)'), html`<input name="code" inputmode="numeric" pattern="\\d{6}" maxlength="6" required autocomplete="one-time-code">`)}
      ${field(t('Yangi parol'), html`<input name="password" type="password" required minlength="8" autocomplete="new-password">`, t('Kamida 8 ta belgi: katta harf, kichik harf va raqam'))}
      <p class="form-err" hidden></p><button class="btn lg" type="submit">${t("Parolni o'zgartirish")}</button></form>
      <p class="center"><a href="#/login">${t('Kirishga qaytish')}</a></p></div></div>`,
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
forms.reset = async (form) => { await post('/api/auth/reset', formData(form)); toast(t("Parol o'zgartirildi. Endi kiring")); go('/login'); };

function terms() {
  return {
    title: t('Foydalanish shartlari'),
    html: html`<div class="prose"><h1>${t('Foydalanish shartlari')}</h1>
    <p>${t("SARANJOM — mijozlar va tozalovchilarni bog'laydigan platforma. Buyurtma narxi buyurtma berilganda belgilanadi va keyin o'zgarmaydi.")}</p>
    <h3>${t('Bekor qilish')}</h3><p>${t("Tozalovchi buyurtmani qabul qilmagan bo'lsa yoki ishga belgilangan muddatdan ko'p vaqt qolgan bo'lsa, bekor qilish bepul. Muddatdan keyin bekor qilinsa, onlayn to'langan summaning 50% qaytariladi.")}</p>
    <h3>${t("Shaxsiy ma'lumotlar")}</h3><p>${t("Manzilingiz va telefon raqamingiz faqat buyurtmani qabul qilgan tozalovchiga ko'rinadi. Parollar xeshlangan holda saqlanadi. Akkauntni istalgan vaqtda o'chirish mumkin.")}</p>
    <h3>${t("Tozalovchilar uchun")}</h3><p>${t("Ariza administrator tomonidan ko'rib chiqiladi. Platforma xizmat haqidan komissiya ushlab qoladi; sizning ulushingiz har bir buyurtmada oldindan ko'rsatiladi.")}</p></div>`,
  };
}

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
  if (query.get('service')) { wiz.service_id = +query.get('service'); wiz.step = 2; }
  if (!wiz.area_id) wiz.area_id = cat.areas[0]?.id;
  if (state.user?.role === 'cleaner' || state.user?.role === 'admin') return { html: html`<div class="empty"><h2>${t('Buyurtmani faqat mijoz akkaunti bera oladi')}</h2></div>` };
  const addresses = state.user ? (await get('/api/addresses')).items : [];
  await loadQuote();
  return { title: t('Buyurtma'), html: html`<div id="wiz">${wizardHtml(cat, addresses)}</div>`, mount: () => { window.__wizAddr = addresses; } };
}

function stepsBar() {
  const names = ['Xizmat', 'Tafsilotlar', 'Vaqt va manzil', 'Tasdiqlash'];
  return html`<ol class="stepper">${names.map((n, i) => html`<li class="${wiz.step === i + 1 ? 'on' : wiz.step > i + 1 ? 'done' : ''}"><span>${i + 1}</span>${t(n)}</li>`)}</ol>`;
}
function summary(cat) {
  const s = cat.services.find((x) => x.id === wiz.service_id);
  return html`<aside class="card sticky"><h3>${t('Buyurtma')}</h3>${s ? html`<p><b>${loc(s)}</b><br><small>${wiz.rooms} ${t('xona')}, ${wiz.bathrooms} ${t('hammom')}</small></p>` : html`<p class="muted">${t('Xizmatni tanlang')}</p>`}
    ${quote ? html`${quoteTable(quote, cat.extras)}<p class="muted">⏱ ${t('Taxminiy davomiyligi')}: ${fmtMin(quote.duration_min)}</p>` : ''}</aside>`;
}
function wizardHtml(cat, addresses) {
  const body = { 1: stepServices, 2: stepDetails, 3: stepWhen, 4: stepConfirm }[wiz.step](cat, addresses);
  return html`${stepsBar()}<div class="wiz-grid"><div>${body}</div>${summary(cat)}</div>`;
}
const stepServices = (cat) => html`<h2>${t('Qaysi xizmat kerak?')}</h2><div class="grid cards">${cat.services.map((s) => html`<button class="card svc pick ${wiz.service_id === s.id ? 'on' : ''}" data-act="wiz-service" data-id="${s.id}"><div class="svc-ic">${svcIcon(s)}</div><h3>${loc(s)}</h3><p>${loc(s, 'desc')}</p><div class="price">${t('dan')} ${money(s.base_price)}</div></button>`)}</div>`;
const counter = (name, label, val, min, max) => html`<div class="counter"><span>${label}</span><div><button type="button" data-act="wiz-count" data-name="${name}" data-d="-1" ${val <= min ? 'disabled' : ''}>−</button><b>${val}</b><button type="button" data-act="wiz-count" data-name="${name}" data-d="1" ${val >= max ? 'disabled' : ''}>+</button></div></div>`;
const stepDetails = (cat) => html`<h2>${t('Uy hajmi va qo\'shimcha xizmatlar')}</h2><div class="card">
  ${counter('rooms', t('Xonalar soni'), wiz.rooms, 1, 20)}${counter('bathrooms', t('Hammomlar soni'), wiz.bathrooms, 0, 10)}
  ${field(t('Tuman'), html`<select data-change="wiz-area">${cat.areas.map((a) => html`<option value="${a.id}" ${a.id === wiz.area_id ? 'selected' : ''}>${loc(a)}${a.surcharge ? ` (+${money(a.surcharge)})` : ''}</option>`)}</select>`)}
  <h3>${t("Qo'shimcha xizmatlar")}</h3>
  <div class="extras">${cat.extras.map((e) => html`<label class="check ex"><input type="checkbox" data-change="wiz-extra" value="${e.slug}" ${wiz.extras.includes(e.slug) ? 'checked' : ''}> <span>${loc(e)}</span><b>+${money(e.price)}</b></label>`)}</div></div>
  <div class="row between"><button class="btn ghost" data-act="wiz-step" data-step="1">${t('Orqaga')}</button><button class="btn" data-act="wiz-step" data-step="3">${t('Davom etish')}</button></div>`;
function stepWhen(cat, addresses) {
  const b = cat.settings.booking, sl = slots(cat), min = todayStr();
  const mine = addresses.filter((a) => a.area_id === wiz.area_id);
  const area = cat.areas.find((a) => a.id === wiz.area_id);
  if (!state.user) return html`<h2>${t('Davom etish uchun kiring')}</h2><div class="card"><p>${t("Buyurtmani rasmiylashtirish uchun akkaunt kerak. Tanlovlaringiz saqlanadi.")}</p><div class="row gap"><a class="btn" href="#/login" data-act="wiz-login">${t('Kirish')}</a><a class="btn ghost" href="#/register" data-act="wiz-login">${t("Ro'yxatdan o'tish")}</a></div></div><button class="btn ghost" data-act="wiz-step" data-step="2">${t('Orqaga')}</button>`;
  return html`<h2>${t('Qachon va qayerda?')}</h2><div class="card">
    <div class="two">${field(t('Sana'), html`<input type="date" name="date" min="${min}" max="${addDays(b.max_days_ahead)}" value="${wiz.date}" data-change="wiz-date">`)}
    ${field(t('Vaqt'), html`<select data-change="wiz-time"><option value="">—</option>${sl.map((s) => html`<option ${wiz.time === s ? 'selected' : ''}>${s}</option>`)}</select>`)}</div>
    <p class="muted">${t('Ish vaqti')}: ${b.work_start}:00 – ${b.work_end}:00. ${t('Buyurtma kamida {n} soat oldin beriladi', { n: b.min_lead_hours })}.</p>
    <h3>${t('Manzil')} <small class="muted">(${loc(area)})</small></h3>
    ${mine.length ? html`<div class="addr-list">${mine.map((a) => html`<label class="check ex"><input type="radio" name="addr" data-change="wiz-addr" value="${a.id}" ${wiz.address_id === a.id ? 'checked' : ''}> <span><b>${a.label}</b> — ${a.street}${a.apartment ? ', ' + a.apartment : ''}</span></label>`)}</div>` : html`<p class="muted">${t("Bu tumanda saqlangan manzil yo'q. Yangisini qo'shing.")}</p>`}
    <details ${mine.length ? '' : 'open'}><summary>${t("Yangi manzil qo'shish")}</summary>
      <form data-form="wiz-addr-new" class="form">${field(t('Nomi'), html`<input name="label" required maxlength="40" placeholder="${t('Uy')}">`)}${field(t("Ko'cha va uy"), html`<input name="street" required minlength="3" maxlength="160">`)}
      <div class="two">${field(t('Xonadon / ofis'), html`<input name="apartment" maxlength="40">`)}${field(t("Qo'shimcha (domofon, qavat)"), html`<input name="notes" maxlength="300">`)}</div>
      <p class="form-err" hidden></p><button class="btn sm" type="submit">${t('Saqlash')}</button></form></details>
    ${field(t("Tozalovchiga izoh"), html`<textarea data-input="wiz-note" maxlength="500" rows="2">${wiz.note}</textarea>`)}
    <h3>${t("To'lov usuli")}</h3>
    <label class="check ex"><input type="radio" name="pay" data-change="wiz-pay" value="cash" ${wiz.payment_method === 'cash' ? 'checked' : ''}> <span>💵 ${t('Naqd — ish tugagach tozalovchiga')}</span></label>
    ${cat.payments.test_card ? html`<label class="check ex"><input type="radio" name="pay" data-change="wiz-pay" value="test_card" ${wiz.payment_method === 'test_card' ? 'checked' : ''}> <span>💳 ${t('Sinov karta (demo)')}</span></label>` : ''}</div>
    <div class="row between"><button class="btn ghost" data-act="wiz-step" data-step="2">${t('Orqaga')}</button><button class="btn" data-act="wiz-step" data-step="4">${t('Davom etish')}</button></div>`;
}
function stepConfirm(cat, addresses) {
  const a = addresses.find((x) => x.id === wiz.address_id), s = cat.services.find((x) => x.id === wiz.service_id);
  return html`<h2>${t('Buyurtmani tekshiring')}</h2><div class="card"><table class="mini">
    <tr><td>${t('Xizmat')}</td><td>${loc(s)}</td></tr><tr><td>${t('Vaqt')}</td><td>${fmtDate(`${wiz.date} ${wiz.time}`)}</td></tr>
    <tr><td>${t('Manzil')}</td><td>${a ? `${a.street}${a.apartment ? ', ' + a.apartment : ''}` : '—'}</td></tr>
    <tr><td>${t("To'lov")}</td><td>${wiz.payment_method === 'cash' ? t('Naqd') : t('Sinov karta')}</td></tr>${wiz.note ? html`<tr><td>${t('Izoh')}</td><td>${wiz.note}</td></tr>` : ''}</table>
    <p class="muted">${t("Hudud tozalovchilariga taklif yuboriladi. Birinchi qabul qilgan tozalovchi biriktiriladi; chat shundan keyin ochiladi.")}</p></div>
    <div class="row between"><button class="btn ghost" data-act="wiz-step" data-step="3">${t('Orqaga')}</button><button class="btn lg" data-act="wiz-submit" data-once="1">${t('Buyurtma berish')} · ${quote ? money(quote.total) : ''}</button></div>`;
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
inputs['wiz-date'] = (el) => { wiz.date = el.value; saveWiz(); };
inputs['wiz-time'] = (el) => { wiz.time = el.value; saveWiz(); };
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
  { path: '/terms', render: terms },
  { path: '/order', render: order },
];
