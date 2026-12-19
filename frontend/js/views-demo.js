// Qo'llanma: sayt qanday ishlaydi, rollar bo'yicha imkoniyatlar va (faqat demo rejimida) tayyor hisoblar.
import { html, icon, loadCatalog, state, t } from './core.js';

// Demo hisoblar scripts/seed.py bilan bir xil; faqat cat.demo yoqilganda (lokal) ko'rsatiladi
const ACCOUNTS = () => [
  ['admin@saranjom.uz', 'Administrator', t('Hamma bo\'lim: xarita, hisob-kitob, shartnomalar, sozlamalar'), 'shield'],
  ['malika@saranjom.uz', 'Mijoz', t('Tarix, hozir bajarilayotgan ish va jonli ro\'yxat'), 'user'],
  ['jasur@saranjom.uz', 'Mijoz', t('Yo\'lda kelayotgan tozalovchini xaritada kuzatish'), 'map'],
  ['aziz@saranjom.uz', 'Mijoz', t('Rus tilidagi kabinet, shikoyat'), 'user'],
  ['elena@saranjom.uz', 'Mijoz', t('Onlayn (sinov) to\'lov va qaytarish'), 'cash'],
  ['john@saranjom.uz', 'Mijoz', t('Ingliz tilidagi kabinet'), 'globe'],
  ['sardor@saranjom.uz', 'Tozalovchi', t('Yo\'lga chiqish: demo yurish va joylashuv ulashish'), 'map'],
  ['nodira@saranjom.uz', 'Tozalovchi', t('Ish jarayonida: ro\'yxat va suratlar'), 'check'],
  ['gulnora@saranjom.uz', 'Tozalovchi', t('Jadval, daromad va hisob-kitob'), 'calendar'],
  ['marina@saranjom.uz', 'Tozalovchi', t('Hamkorlik shartnomasini hali imzolamagan'), 'log'],
  ['dilnoza@saranjom.uz', 'Tozalovchi', t('Arizasi tasdiq kutmoqda'), 'clock'],
];

const FLOW = () => [
  ['plus', t('1. Buyurtma'), t("Mijoz xizmat, xonalar soni, vaqt va manzilni tanlaydi. Narx darhol ko'rinadi va keyin o'zgarmaydi.")],
  ['check', t('2. Qabul qilish'), t("Shu tumanda ishlaydigan tozalovchilarga taklif boradi. Birinchi qabul qilgan biriktiriladi, shartnoma tayyor bo'ladi.")],
  ['map', t('3. Yo\'lda va ishda'), t("Tozalovchi joylashuvini ulashadi, mijoz xaritada kuzatadi. Ish davomida ro'yxat va suratlar jonli yangilanadi.")],
  ['star', t('4. Yakunlash'), t("Ish tugagach dalolatnoma va chek tayyor bo'ladi, mijoz tasdiqlaydi va baho beradi, hisob-kitob yangilanadi.")],
];

const ROLE_CARDS = () => [
  ['user', t('Mijoz'), [t('Buyurtma berish va bekor qilish'), t('Tozalovchini xaritada kuzatish'), t("Chat, to'lovlar tarixi va cheklar"), t('Shartnoma va dalolatnoma'), t('Baho, shikoyat, qayta buyurtma')]],
  ['award', t('Tozalovchi'), [t("Takliflarni qabul qilish, jadval"), t("Yo'lga chiqqanda joylashuv ulashish"), t("Tozalash ro'yxati va oldin/keyin suratlari"), t('Daromad, daraja va hisob-kitob'), t('Hamkorlik shartnomasi va dalolatnomalar')]],
  ['shield', t('Administrator'), [t('Panel va tahlil, jonli xarita'), t('Arizalarni tasdiqlash, buyurtmalarni boshqarish'), t("To'lovlar, hisob-kitob, shartnomalar"), t('Shikoyat, sharh va xabarlar'), t('Katalog, sozlamalar, audit jurnali')]],
];

const SCENARIO = () => [
  t("jasur@saranjom.uz bilan kiring va faol buyurtmani oching: tozalovchi xaritada ko'rinadi."),
  t("Boshqa brauzerda (yoki maxfiy oynada) sardor@saranjom.uz bilan kiring, shu ishni oching va «Demo yurish»ni bosing: mijoz xaritasida belgi harakatlanadi."),
  t("admin@saranjom.uz bilan kirib «Xarita» bo'limida hamma faol buyurtma va tozalovchilarni ko'ring."),
  t("Sardor hisobida «Ishni boshlash», keyin «Ishni yakunlash»ni bosing."),
  t("Jasur hisobida ishni tasdiqlang, dalolatnoma va chekni oching."),
  t("Admin hisobida «Hisob-kitob» bo'limida qoldiqni ko'rib, o'tkazmani qayd eting."),
];

async function demo() {
  const cat = await loadCatalog();
  return { title: t("Qo'llanma"), html: html`<div class="demo-page">
    <header class="prose"><h1>${t('SARANJOM qanday ishlaydi')}</h1><p class="muted">${t("Mijoz buyurtma beradi, tozalovchi bajaradi, administrator nazorat qiladi. Hammasi bitta joyda.")}</p></header>
    <div class="grid cards">${FLOW().map(([ic, title, text]) => html`<div class="card" data-reveal><span class="ic-bub">${icon(ic, 22)}</span><h3>${title}</h3><p class="muted">${text}</p></div>`)}</div>
    <h2>${t('Har bir rol nima qila oladi')}</h2>
    <div class="grid cards">${ROLE_CARDS().map(([ic, title, items]) => html`<div class="card" data-reveal><span class="ic-bub">${icon(ic, 22)}</span><h3>${title}</h3><ul class="feature-list">${items.map((x) => html`<li>${x}</li>`)}</ul></div>`)}</div>
    <h2>${t("To'lov, shartnoma va joylashuv")}</h2>
    <div class="grid cards">
      <div class="card"><h3>${t("To'lov")}</h3><p class="muted">${t("Naqd pul ish tugagach tozalovchiga beriladi. Onlayn to'lov hozircha sinov rejimida: haqiqiy pul yechilmaydi. Tozalovchi bilan qoldiq «Hisob-kitob» bo'limida yuritiladi.")}</p></div>
      <div class="card"><h3>${t('Shartnomalar')}</h3><p class="muted">${t("Har buyurtmaga shartnoma, ish yakunlangach dalolatnoma tayyor bo'ladi. Tozalovchi hamkorlik shartnomasini elektron qabul qiladi. Hujjatlarni chop etish yoki PDF saqlash mumkin.")}</p></div>
      <div class="card"><h3>${t('Joylashuv')}</h3><p class="muted">${t("Tozalovchi o'zi yoqqandagina ulashiladi, faqat shu buyurtma tomonlari va administrator ko'radi, ish tugagach o'chadi.")}</p></div>
    </div>
    ${cat.demo ? html`<h2 id="accounts">${t('Demo hisoblar')}</h2>
      <p class="muted">${t('Barcha hisoblar uchun parol')}: <code>Saranjom-2026</code>. ${t('Hisoblar va ma\'lumotlar to\'qima, faqat sinash uchun.')}</p>
      <div class="table-wrap"><table class="tbl acc-tbl"><thead><tr><th>Email</th><th>${t('Rol')}</th><th>${t("Nimani ko'rish mumkin")}</th><th></th></tr></thead><tbody>
        ${ACCOUNTS().map(([email, role, what, ic]) => html`<tr><td><code>${email}</code></td><td>${icon(ic, 16)} ${t(role)}</td><td>${what}</td><td>${state.user ? '' : html`<a class="btn sm" href="#/login?demo=${email}">${t('Kirish')}</a>`}</td></tr>`)}</tbody></table></div>
      ${state.user ? html`<p class="muted">${t('Boshqa hisobga o\'tish uchun avval chiqing.')}</p>` : ''}
      <h2>${t('Sinab ko\'rish ssenariysi')}</h2><ol class="scenario">${SCENARIO().map((x) => html`<li>${x}</li>`)}</ol>` : ''}
  </div>` };
}

export const demoRoutes = [{ path: '/demo', render: demo }];
