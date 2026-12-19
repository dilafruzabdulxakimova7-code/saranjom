// To'lovlar: mijozning to'lov tarixi, tozalovchi hisob-kitobi, administratorning o'tkazma qaydi.
import { act, forms, refresh } from './bus.js';
import { closeModal, fmtStamp, formData, get, html, icon, loadCatalog, loc, modal, money, post, raw, t, toast, PAY } from './core.js';
import { banner, empty } from './views-shared.js';

const METHOD = { bank: "Bank o'tkazmasi", card: 'Kartaga', cash: 'Naqd' };
const stat = (label, value, cls = '') => html`<div class="kpi ${cls}"><b>${value}</b><span>${label}</span></div>`;
const table = (head, rows, nums = []) => html`<div class="table-wrap"><table class="tbl"><thead><tr>${head.map((h, i) => html`<th class="${nums.includes(i) ? 'num' : ''}">${h}</th>`)}</tr></thead><tbody>${rows}</tbody></table></div>`;

// ---------- mijoz ----------
async function customerPayments() {
  const [r, cat] = await Promise.all([get('/api/payments'), loadCatalog()]);
  const rows = r.items.map((p) => html`<tr><td>${fmtStamp(p.created_at)}</td><td><a href="#/customer/bookings/${p.booking_id}">№${p.booking_id} · ${loc(p, 'service_name')}</a></td>
      <td>${t(PAY[p.provider] || p.provider)}</td><td><span class="badge ${p.status === 'paid' ? 'ok' : 'warn'}">${p.status === 'paid' ? t("To'langan") : t('Qaytarilgan')}</span></td>
      <td class="num">${p.status === 'refunded' ? '−' : ''}${money(p.amount)}</td>
      <td><button type="button" class="btn ghost sm" data-act="receipt-open" data-id="${p.booking_id}" aria-label="${t('Chek')} №${p.booking_id}">${icon('print', 16)} ${t('Chek')}</button></td></tr>`);
  return { title: t("To'lovlar"), html: html`${banner('customer', t("To'lovlar"), t("Barcha to'lovlar, qaytarishlar va cheklar"))}
    <div class="kpis">${stat(t("To'langan"), money(r.totals.paid))}${stat(t('Qaytarilgan'), money(r.totals.refunded))}${stat(t("Ish tugagach to'lanadi"), money(r.totals.due))}</div>
    <div class="card how-pay"><h3>${t("To'lov usullari")}</h3><ul>
      <li>${icon('cash', 18)} <span><b>${t('Naqd')}</b> — ${t("ish tugagach tozalovchiga berasiz")}</span></li>
      ${cat.payments.test_card ? html`<li>${icon('lock', 18)} <span><b>${t('Sinov karta')}</b> — ${t("sinov rejimi: haqiqiy pul yechilmaydi, karta raqami so'ralmaydi")}</span></li>` : ''}</ul></div>
    ${r.items.length ? table([t('Sana'), t('Buyurtma'), t('Usul'), t('Holat'), t('Summa'), ''], rows, [4]) : empty(t("Hali to'lov yo'q"), html`<a class="btn" href="#/order">${t('Buyurtma berish')}</a>`)}` };
}

// ---------- tozalovchi ----------
const ENTRY = { card_earned: 'Onlayn to\'langan ish: ulushingiz', cash_commission: 'Naqd ish: platforma komissiyasi', settlement: "O'tkazma" };

export const balanceWords = (balance) => (balance > 0 ? t('Platforma sizga qarzdor') : balance < 0 ? t('Siz platformaga komissiya qarzdorsiz') : t('Hisob-kitob yopilgan'));

async function cleanerPayouts() {
  const r = await get('/api/cleaner/balance');
  const rows = r.entries.map((e) => html`<tr><td>${fmtStamp(e.at)}</td><td>${t(ENTRY[e.kind])}${e.booking_id ? html` · <a href="#/cleaner/jobs/${e.booking_id}">№${e.booking_id}</a>` : ''}${e.method ? ` · ${t(METHOD[e.method])}` : ''}${e.note ? html`<small class="cell-note">${e.note}</small>` : ''}</td>
      <td class="num ${e.amount < 0 ? 'neg' : 'pos'}">${e.amount < 0 ? '−' : '+'}${money(Math.abs(e.amount))}</td></tr>`);
  return { title: t('Hisob-kitob'), html: html`${banner('cleaner', t('Hisob-kitob'), t('Platforma bilan qoldiq va barcha yozuvlar'))}
    <div class="card balance ${r.balance < 0 ? 'owe' : ''}"><span>${balanceWords(r.balance)}</span><b>${money(Math.abs(r.balance))}</b>
      <small>${t("Naqd ishda pulni mijozdan o'zingiz olasiz va faqat komissiyani topshirasiz. Onlayn to'langan ishda platforma sizga ulushingizni o'tkazadi.")}</small></div>
    <div class="kpis">${stat(t('Onlayn ishlardan ulush'), money(r.totals.card_payout))}${stat(t('Naqd ishlardan komissiya'), money(r.totals.cash_commission))}${stat(t("O'tkazilgan"), money(Math.abs(r.totals.settled)))}</div>
    ${r.entries.length ? table([t('Sana'), t('Izoh'), t('Summa')], rows, [2]) : empty(t("Hali yozuv yo'q. Birinchi ish yakunlangach paydo bo'ladi"))}` };
}

// ---------- administrator ----------
let payees = [];

async function adminPayouts() {
  const r = await get('/api/admin/payouts');
  payees = r.cleaners;
  const rows = r.cleaners.map((c) => html`<tr><td><button type="button" class="link-btn" data-drawer="user" data-arg="${c.id}">${c.full_name}</button></td><td>${c.jobs}</td>
      <td class="num">${money(c.card_payout)}</td><td class="num">${money(c.cash_commission)}</td>
      <td class="num ${c.balance < 0 ? 'neg' : c.balance > 0 ? 'pos' : ''}">${c.balance < 0 ? '−' : ''}${money(Math.abs(c.balance))}</td>
      <td>${c.balance ? html`<button type="button" class="btn sm" data-act="settle-open" data-id="${c.id}">${c.balance > 0 ? t("To'lovni qayd etish") : t('Qabulni qayd etish')}</button>` : html`<span class="badge ok">${t('Yopilgan')}</span>`}</td></tr>`);
  const history = r.settlements.map((s) => html`<tr><td>${fmtStamp(s.created_at)}</td><td>${s.cleaner}</td><td>${s.amount > 0 ? t('Tozalovchiga to\'landi') : t('Komissiya qabul qilindi')} · ${t(METHOD[s.method])}${s.note ? html`<small class="cell-note">${s.note}</small>` : ''}</td><td class="num">${money(Math.abs(s.amount))}</td></tr>`);
  return { title: t('Hisob-kitob'), html: html`${banner('admin', t('Tozalovchilar bilan hisob-kitob'), t("Tizim pul o'tkazmaydi: o'tkazma tashqarida qilinadi va shu yerda qayd etiladi"))}
    <div class="kpis">${stat(t('Platforma to\'lashi kerak'), money(r.totals.platform_owes))}${stat(t('Tozalovchilar topshirishi kerak'), money(r.totals.cleaners_owe))}</div>
    ${r.cleaners.length ? table([t('Tozalovchi'), t('Ishlar'), t('Onlayn ulush'), t('Naqd komissiya'), t('Qoldiq'), ''], rows, [2, 3, 4]) : empty(t("Tozalovchi yo'q"))}
    <h2>${t("O'tkazmalar tarixi")}</h2>${r.settlements.length ? table([t('Sana'), t('Tozalovchi'), t('Izoh'), t('Summa')], history) : empty(t("Hali o'tkazma qayd etilmagan"))}` };
}

act['settle-open'] = (el) => {
  const c = payees.find((x) => x.id === +el.dataset.id);
  if (!c) return;
  const owed = Math.abs(c.balance);
  modal(html`<form data-form="settle" data-id="${c.id}" data-sign="${c.balance > 0 ? 1 : -1}" class="form">
    <h3>${c.balance > 0 ? t('{name}ga to\'lovni qayd etish', { name: c.full_name }) : t('{name}dan komissiya qabulini qayd etish', { name: c.full_name })}</h3>
    <p class="muted">${t('Qoldiq')}: <b>${money(owed)}</b></p>
    <label class="field"><span>${t('Summa')}</span><input name="amount" type="number" inputmode="numeric" min="1" max="${owed}" step="1" value="${owed}" required></label>
    <label class="field"><span>${t('Usul')}</span><select name="method">${Object.entries(METHOD).map(([k, v]) => html`<option value="${k}">${t(v)}</option>`)}</select></label>
    <label class="field"><span>${t('Izoh (ixtiyoriy)')}</span><input name="note" maxlength="200"></label>
    <p class="form-err" hidden></p><div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn" type="submit">${t('Qayd etish')}</button></div></form>`);
};
forms.settle = async (form) => {
  const d = formData(form);
  await post(`/api/admin/payouts/${form.dataset.id}`, { amount: Math.round(Number(d.amount)) * Number(form.dataset.sign), method: d.method, note: d.note || undefined });
  closeModal(); toast(t('Qayd etildi')); refresh();
};

export const billingRoutes = [
  { path: '/customer/payments', roles: ['customer'], render: customerPayments },
  { path: '/cleaner/payouts', roles: ['cleaner'], render: cleanerPayouts },
  { path: '/admin/payouts', roles: ['admin'], render: adminPayouts },
];
