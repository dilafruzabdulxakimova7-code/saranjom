// Shartnomalar: buyurtma shartnomasi, bajarilgan ish dalolatnomasi, hamkorlik shartnomasi va hujjatlar ro'yxati.
import { forms, refresh } from './bus.js';
import { fmtDate, fmtMin, fmtStamp, get, html, icon, loadCatalog, loc, money, post, state, statusBadge, t, toast, PAY } from './core.js';
import { banner, empty } from './views-shared.js';

const toolbar = (back) => html`<div class="row between wrap no-print"><a class="btn ghost sm" href="#${back}">← ${t('Orqaga')}</a><button type="button" class="btn" data-act="print">${icon('print', 18)} ${t('Chop etish yoki PDF saqlash')}</button></div>`;
const or = (v) => v || '—';
const section = (title, ...body) => html`<section><h3>${title}</h3>${body}</section>`;
const p = (text) => html`<p>${text}</p>`;
const list = (items) => html`<ul>${items.map((x) => html`<li>${x}</li>`)}</ul>`;
const facts = (rows) => html`<table class="mini doc-facts">${rows.filter(Boolean).map(([k, v]) => html`<tr><td>${k}</td><td>${v}</td></tr>`)}</table>`;
const requisites = (c) => html`<div class="party"><h4>${t('Platforma')}</h4><p><b>${c.company_name}</b><br>${t('STIR')}: ${or(c.company_inn)}<br>${or(c.company_address)}<br>${or(c.company_bank)}<br>${t('Direktor')}: ${or(c.company_director)}</p></div>`;
const missing = (c) => (c.company_inn && c.company_address ? '' : html`<p class="warn-box">${t("Namuna hujjat: kompaniya rekvizitlari hali to'ldirilmagan")}</p>`);
const paper = (title, number, date, body) => html`<article class="doc card"><header><b class="logo-text">SARANJOM</b><h1>${title}</h1><p class="muted">№${number} · ${date} · ${t('Toshkent')}</p></header>${body}</article>`;
const address = (d) => `${loc(d, 'area_name')}, ${d.street}${d.apartment ? ', ' + d.apartment : ''}`;

// Qorong'i mavzuda ham qog'ozga yorug' ranglar bilan chiqadi
let themeBefore = null;
window.addEventListener('beforeprint', () => { themeBefore = document.documentElement.dataset.theme; document.documentElement.dataset.theme = 'light'; });
window.addEventListener('afterprint', () => { if (themeBefore !== null) document.documentElement.dataset.theme = themeBefore || ''; themeBefore = null; });

// ---------- buyurtma shartnomasi ----------
async function contract({ params }) {
  const { contract: c } = await get(`/api/bookings/${params.id}/contract`);
  const back = state.user.role === 'admin' ? `/admin/bookings/${c.booking_id}` : `/customer/bookings/${c.booking_id}`;
  const body = html`${missing(c.company)}
    ${c.status === 'cancelled' ? html`<p class="warn-box">${t('Buyurtma bekor qilingan: shartnoma kuchga kirmagan yoki tugatilgan')}</p>` : ''}
    ${p(t("{company} (keyingi o'rinlarda «Platforma») va {customer} (keyingi o'rinlarda «Buyurtmachi») quyidagilar haqida kelishdilar. Shartnoma buyurtma rasmiylashtirilganda ommaviy ofertani qabul qilish yo'li bilan tuzilgan.", { company: c.company.company_name, customer: c.customer.name }))}
    ${section(t('1. Shartnoma predmeti'), p(t("Platforma mustaqil tozalovchi orqali quyidagi xizmat ko'rsatilishini tashkil etadi:")), facts([
      [t('Xizmat'), loc(c, 'service_name')], [t('Manzil'), address(c)], [t('Vaqt'), `${fmtDate(c.scheduled_at)} (${fmtMin(c.duration_min)})`], [t('Xonalar / hammomlar'), `${c.rooms} / ${c.bathrooms}`],
      c.extras.length && [t("Qo'shimcha"), c.extras.map((e) => loc(e)).join(', ')], [t('Tozalovchi'), c.cleaner ? c.cleaner.name : t('hali biriktirilmagan')]]))}
    ${section(t("2. Narx va to'lov"), facts([[t('Jami'), money(c.price_total)], [t("To'lov usuli"), t(PAY[c.payment_method])]]),
      p(t("Narx buyurtma paytida belgilanadi va keyin o'zgarmaydi. Naqd to'lov ish tugagach tozalovchiga beriladi; onlayn to'lov buyurtma paytida amalga oshiriladi.")))}
    ${section(t('3. Bekor qilish'), p(t("Ishga {h} soatdan ko'p vaqt qolganda bekor qilish bepul. Kechroq bekor qilinsa, onlayn to'langan summaning {p}% qaytariladi. Tozalovchi hali biriktirilmagan bo'lsa, summa to'liq qaytariladi.", { h: c.terms.free_cancel_hours, p: c.terms.late_refund_percent })))}
    ${section(t('4. Tomonlarning majburiyatlari'), list([
      t("Platforma: arizasi tasdiqlangan tozalovchini biriktiradi, ish jarayonini ko'rsatib boradi va shikoyatlarni ko'rib chiqadi."),
      t("Buyurtmachi: uyga kirish imkonini, suv va elektrni ta'minlaydi, qimmatbaho buyumlarni olib qo'yadi, ishni tekshirib tasdiqlaydi.")]))}
    ${section(t('5. Sifat va shikoyatlar'), p(t("Buyurtmachi ilova orqali shikoyat yozishi mumkin. Administrator ro'yxat va oldin/keyin suratlari asosida ko'rib chiqadi va qaror yozadi.")))}
    ${section(t("6. Shaxsiy ma'lumotlar"), p(t("Manzil, telefon va joylashuv faqat shu buyurtma tomonlariga va administratorga ko'rinadi.")))}
    <div class="parties">${requisites(c.company)}<div class="party"><h4>${t('Buyurtmachi')}</h4><p><b>${c.customer.name}</b><br>${or(c.customer.phone)}<br>${or(c.customer.email)}</p></div></div>
    <p class="signed">${icon('check', 16)} ${t('Elektron rozilik qayd etilgan')}: ${fmtStamp(c.accepted_at)}</p>`;
  return { title: `${t('Shartnoma')} ${c.number}`, html: html`${toolbar(back)}${paper(t("Tozalash xizmati ko'rsatish shartnomasi"), c.number, fmtStamp(c.accepted_at).slice(0, 10), body)}` };
}

// ---------- bajarilgan ish dalolatnomasi ----------
async function actDoc({ params }) {
  const { act: a } = await get(`/api/bookings/${params.id}/act`);
  const back = { customer: `/customer/bookings/${a.booking_id}`, cleaner: `/cleaner/jobs/${a.booking_id}`, admin: `/admin/bookings/${a.booking_id}` }[state.user.role];
  const body = html`${missing(a.company)}
    ${p(t("Ushbu dalolatnoma {number}-sonli shartnoma bo'yicha xizmat ko'rsatilganini qayd etadi.", { number: a.contract_number }))}
    ${facts([[t('Xizmat'), loc(a, 'service_name')], [t('Manzil'), address(a)], [t('Buyurtmachi'), a.customer], [t('Tozalovchi'), or(a.cleaner)],
      a.extras.length && [t("Qo'shimcha"), a.extras.map((e) => loc(e)).join(', ')], a.tasks.total && [t("Bajarilgan ro'yxat bandlari"), `${a.tasks.done} / ${a.tasks.total}`],
      a.report && [t('Hisobot'), a.report], [a.share ? t('Sizning ulushingiz') : t('Xizmat qiymati'), money(a.amount)], [t("To'lov usuli"), t(PAY[a.payment_method])]])}
    <p class="signed">${a.confirmed_at ? html`${icon('check', 16)} ${t('Buyurtmachi ishni tasdiqlagan')}: ${fmtStamp(a.confirmed_at)}` : t('Buyurtmachi hali tasdiqlamagan')}</p>
    <div class="parties"><div class="party sign"><h4>${t('Buyurtmachi')}</h4><p>${a.customer}</p><span></span></div><div class="party sign"><h4>${t('Tozalovchi')}</h4><p>${or(a.cleaner)}</p><span></span></div></div>`;
  return { title: `${t('Dalolatnoma')} ${a.number}`, html: html`${toolbar(back)}${paper(t('Bajarilgan ishlar dalolatnomasi'), a.number, fmtStamp(a.date).slice(0, 10), body)}` };
}

// ---------- hamkorlik shartnomasi ----------
async function partner() {
  const [r, cat] = await Promise.all([get('/api/agreements/partner'), loadCatalog()]);
  const hours = cat.settings.booking.free_cancel_hours;
  const body = html`${missing(r.company)}
    ${p(t("{company} (keyingi o'rinlarda «Platforma») va tozalovchi {name} (keyingi o'rinlarda «Ijrochi») o'rtasidagi hamkorlik shartlari.", { company: r.company.company_name, name: state.user.full_name }))}
    ${section(t('1. Predmet'), p(t("Platforma Ijrochiga buyurtma takliflarini yuboradi. Ijrochi taklifni o'z xohishi bilan qabul qiladi va ishni mustaqil ijrochi sifatida bajaradi.")))}
    ${section(t('2. Komissiya'), p(t("Platforma har bir buyurtmadan {p}% komissiya oladi. Ijrochi ulushi ishni qabul qilishdan oldin ko'rsatiladi; foiz o'zgarsa, faqat yangi buyurtmalarga qo'llanadi.", { p: r.commission_percent })))}
    ${section(t('3. Hisob-kitob'), list([
      t("Naqd to'lovda Ijrochi pulni buyurtmachidan oladi va komissiyani Platformaga topshiradi."),
      t("Onlayn to'lovda Platforma Ijrochi ulushini unga o'tkazadi."),
      t("Barcha yozuvlar va qoldiq «Hisob-kitob» bo'limida ko'rinadi.")]))}
    ${section(t('4. Ijrochining majburiyatlari'), list([
      t("Belgilangan vaqtda yetib borish, tozalash ro'yxatini bajarish va suratlarni yuklash."),
      t("Buyurtmachining manzili, telefoni va boshqa ma'lumotlarini begonalarga bermaslik."),
      t("Ishga {n} soatdan kam qolganda voz kechish faqat administrator orqali.", { n: hours })]))}
    ${section(t('5. Joylashuv'), p(t("Joylashuv faqat Ijrochi ulashish tugmasini bosganda va faqat faol ish uchun yuboriladi. Faqat oxirgi nuqta saqlanadi va ish tugagach o'chiriladi.")))}
    ${section(t('6. Tugatish'), p(t("Tomonlar hamkorlikni istalgan vaqtda tugatishi mumkin; bunda hisob-kitobdagi qoldiq yopiladi.")))}
    <div class="parties">${requisites(r.company)}<div class="party"><h4>${t('Ijrochi')}</h4><p><b>${state.user.full_name}</b><br>${or(state.user.phone)}<br>${state.user.email}</p></div></div>
    ${r.accepted ? html`<p class="signed">${icon('check', 16)} ${t('Siz qabul qilgansiz')}: ${fmtStamp(r.accepted.accepted_at)} (${t('{n}-versiya', { n: r.accepted.version })})</p>`
      : html`<form data-form="sign-partner" class="form no-print"><label class="check"><input type="checkbox" name="accept" required> <span>${t("Shartnomani o'qidim va shartlarini qabul qilaman")}</span></label>
        <p class="form-err" hidden></p><button class="btn" type="submit">${t('Qabul qilaman')}</button></form>`}`;
  return { title: t('Hamkorlik shartnomasi'), html: html`${toolbar('/cleaner/documents')}${paper(t('Hamkorlik shartnomasi'), `HK-${String(state.user.id).padStart(5, '0')}`, t('{n}-versiya', { n: r.version }), body)}` };
}
forms['sign-partner'] = async (form) => {
  await post('/api/agreements/partner', { accept: form.elements.accept.checked });
  toast(t('Shartnoma qabul qilindi'));
  refresh();
};

// ---------- hujjatlar ro'yxati ----------
const docLink = (href, label, ic = 'log') => html`<a class="btn ghost sm" href="#${href}">${icon(ic, 16)} ${label}</a>`;
const docRow = (b, links) => html`<div class="card doc-row"><div><b>№${b.id} · ${loc(b, 'service_name')}</b><small>${fmtDate(b.scheduled_at)} · ${loc(b, 'area_name')}</small>${statusBadge(b.status)}</div><div class="row gap wrap">${links}</div></div>`;
const allBookings = async () => {
  const [a, b] = await Promise.all([get('/api/bookings?group=active'), get('/api/bookings?group=past')]);
  return [...a.items, ...b.items].sort((x, y) => y.scheduled_at.localeCompare(x.scheduled_at));
};

async function customerDocuments() {
  const items = (await allBookings()).filter((b) => b.status !== 'cancelled');
  return { title: t('Hujjatlar'), html: html`${banner('customer', t('Shartnomalar va hujjatlar'), t("Har bir buyurtma uchun shartnoma, ish tugagach dalolatnoma va chek"))}
    <p class="row gap wrap"><a class="btn ghost sm" href="#/terms">${t('Foydalanish shartlari (oferta)')}</a><a class="btn ghost sm" href="#/privacy">${t('Maxfiylik siyosati')}</a></p>
    ${items.length ? items.map((b) => docRow(b, html`${docLink(`/doc/contract/${b.id}`, t('Shartnoma'))}${b.status === 'completed' ? docLink(`/doc/act/${b.id}`, t('Dalolatnoma'), 'check') : ''}`)) : empty(t("Hali hujjat yo'q. Birinchi buyurtmadan so'ng paydo bo'ladi"), html`<a class="btn" href="#/order">${t('Buyurtma berish')}</a>`)}` };
}

async function cleanerDocuments() {
  const [r, items] = await Promise.all([get('/api/agreements/partner'), allBookings()]);
  const done = items.filter((b) => b.status === 'completed');
  return { title: t('Hujjatlar'), html: html`${banner('cleaner', t('Shartnomalar va hujjatlar'), t("Hamkorlik shartnomasi va bajarilgan ishlar dalolatnomalari"))}
    <div class="card doc-row"><div><b>${t('Hamkorlik shartnomasi')}</b><small>${t('{n}-versiya', { n: r.version })}</small>
      <span class="badge ${r.accepted ? 'ok' : 'warn'}">${r.accepted ? t('Qabul qilingan') : t('Qabul qilinmagan')}</span></div>
      <div class="row gap wrap">${docLink('/doc/partner', r.accepted ? t("Ko'rish") : t("O'qish va qabul qilish"))}<a class="btn ghost sm" href="#/cleaner/profile">${t('Shaxsiy hujjatlarim')}</a></div></div>
    <h2>${t('Dalolatnomalar')}</h2>${done.length ? done.map((b) => docRow(b, docLink(`/doc/act/${b.id}`, t('Dalolatnoma'), 'check'))) : empty(t("Hali yakunlangan ish yo'q"))}` };
}

async function adminContracts() {
  const [r, items] = await Promise.all([get('/api/admin/agreements'), allBookings()]);
  const signed = r.cleaners.filter((c) => c.accepted_at).length;
  return { title: t('Shartnomalar'), html: html`${banner('admin', t('Shartnomalar'), t("Rekvizitlar, hamkorlik shartnomalari va buyurtma hujjatlari"))}
    <div class="grid two-col"><div class="card"><h3>${t('Kompaniya rekvizitlari')}</h3>${facts([[t('Nomi'), r.company.company_name], [t('STIR'), or(r.company.company_inn)], [t('Manzil'), or(r.company.company_address)], [t('Direktor'), or(r.company.company_director)], [t('Hisob raqami'), or(r.company.company_bank)]])}
        <a class="btn ghost sm" href="#/admin/settings?s=contracts">${icon('cog', 16)} ${t("Tahrirlash")}</a></div>
      <div class="card"><h3>${t('Hamkorlik shartnomasi')}</h3>${facts([[t('Versiya'), r.version], [t('Imzolaganlar'), `${signed} / ${r.cleaners.length}`], [t('Majburiy'), r.required ? t('Ha') : t("Yo'q")]])}
        <p class="dr-note">${icon('info', 16)} ${t("Shartnoma matnlari shablon. Haqiqiy faoliyatdan oldin yurist tekshirishi kerak.")}</p></div></div>
    <h2>${t('Tozalovchilar')}</h2><div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Tozalovchi')}</th><th>Email</th><th>${t('Hamkorlik shartnomasi')}</th></tr></thead><tbody>${r.cleaners.map((c) => html`<tr><td><button type="button" class="link-btn" data-drawer="user" data-arg="${c.id}">${c.full_name}</button></td><td>${c.email}</td>
      <td>${c.accepted_at ? html`<span class="badge ok">${fmtStamp(c.accepted_at)}</span>` : html`<span class="badge warn">${t('Qabul qilinmagan')}</span>`}</td></tr>`)}</tbody></table></div>
    <h2>${t('Buyurtma hujjatlari')}</h2>${items.slice(0, 30).map((b) => docRow(b, html`${docLink(`/doc/contract/${b.id}`, t('Shartnoma'))}${b.status === 'completed' ? docLink(`/doc/act/${b.id}`, t('Dalolatnoma'), 'check') : ''}`))}` };
}

export const contractRoutes = [
  { path: '/doc/contract/:id', roles: ['customer', 'admin'], render: contract },
  { path: '/doc/act/:id', roles: ['customer', 'cleaner', 'admin'], render: actDoc },
  { path: '/doc/partner', roles: ['cleaner'], render: partner },
  { path: '/customer/documents', roles: ['customer'], render: customerDocuments },
  { path: '/cleaner/documents', roles: ['cleaner'], render: cleanerDocuments },
  { path: '/admin/contracts', roles: ['admin'], render: adminContracts },
];
