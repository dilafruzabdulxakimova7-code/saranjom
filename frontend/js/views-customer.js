// Mijoz kabineti: panel, buyurtmalar, buyurtma tafsiloti, manzillar.
import { act, forms, inputs, refresh } from './bus.js';
import { HOME, ApiError, closeModal, confirmBox, del, fmtDate, fmtMin, formData, get, go, html, loc, loadCatalog, modal, money, post, put, stars, state, statusBadge, svcIcon, t, toast, PAY, PAYSTATE } from './core.js';
import { bookingRow, empty, extrasText, timeline } from './views-shared.js';
import { quoteTable } from './views-public.js';

async function dashboard() {
  const d = await get('/api/customer/dashboard');
  const c = d.counts;
  return { title: t('Bosh sahifa'), html: html`<div class="row between wrap"><h1>${t('Salom')}, ${state.user.full_name.split(' ')[0]}!</h1><a class="btn" href="#/order">+ ${t('Yangi buyurtma')}</a></div>
    <div class="kpis"><div class="kpi"><b>${c.active}</b><span>${t('Faol buyurtmalar')}</span></div><div class="kpi"><b>${c.completed}</b><span>${t('Bajarilgan')}</span></div><div class="kpi"><b>${money(c.spent)}</b><span>${t('Jami sarflangan')}</span></div></div>
    ${d.next ? html`<h2>${t('Eng yaqin buyurtma')}</h2>${bookingRow(d.next, `/customer/bookings/${d.next.id}`, d.next.cleaner ? `🧹 ${d.next.cleaner.full_name}` : t('Tozalovchi qidirilmoqda...'))}` : html`<div class="card cta-mini"><p>${t("Faol buyurtma yo'q. Uyni tozalatamizmi?")}</p><a class="btn" href="#/order">${t('Buyurtma berish')}</a></div>`}
    ${d.to_review.length ? html`<h2>${t('Baho kutayotgan ishlar')}</h2>${d.to_review.map((b) => bookingRow(b, `/customer/bookings/${b.id}`, t('Baho bering')))}` : ''}` };
}

async function bookings({ query }) {
  const group = query.get('g') || 'active';
  const r = await get(`/api/bookings?group=${group}`);
  return { title: t('Buyurtmalarim'), html: html`<div class="row between wrap"><h1>${t('Buyurtmalarim')}</h1><a class="btn" href="#/order">+ ${t('Yangi buyurtma')}</a></div>
    <div class="tabs"><a href="#/customer/bookings?g=active" class="${group === 'active' ? 'on' : ''}">${t('Faol')}</a><a href="#/customer/bookings?g=past" class="${group === 'past' ? 'on' : ''}">${t('Tarix')}</a></div>
    ${r.items.length ? r.items.map((b) => bookingRow(b, `/customer/bookings/${b.id}`, b.cleaner ? `🧹 ${b.cleaner.full_name}` : '')) : empty(group === 'active' ? t("Faol buyurtmalar yo'q") : t("Tarix bo'sh"), html`<a class="btn" href="#/order">${t('Buyurtma berish')}</a>`)}` };
}

export function detailTable(b) {
  return html`<table class="mini"><tr><td>${t('Xizmat')}</td><td>${loc(b, 'service_name')}</td></tr><tr><td>${t('Vaqt')}</td><td>${fmtDate(b.scheduled_at)} (${fmtMin(b.duration_min)})</td></tr>
    <tr><td>${t('Hudud')}</td><td>${loc(b, 'area_name')}</td></tr>${b.address ? html`<tr><td>${t('Manzil')}</td><td>${b.address.street}${b.address.apartment ? ', ' + b.address.apartment : ''}${b.address.notes ? html`<br><small>${b.address.notes}</small>` : ''}</td></tr>` : ''}
    <tr><td>${t('Xonalar / hammomlar')}</td><td>${b.rooms} / ${b.bathrooms}</td></tr>${b.extras.length ? html`<tr><td>${t("Qo'shimcha")}</td><td>${extrasText(b)}</td></tr>` : ''}
    <tr><td>${t("To'lov")}</td><td>${t(PAY[b.payment_method])} · ${t(PAYSTATE[b.payment_status])}</td></tr>${b.note ? html`<tr><td>${t('Izoh')}</td><td>${b.note}</td></tr>` : ''}
    ${b.cancel_reason ? html`<tr><td>${t('Bekor qilish sababi')}</td><td>${b.cancel_reason === 'expired' ? t('Tozalovchi topilmadi') : b.cancel_reason}</td></tr>` : ''}
    ${b.completion_report ? html`<tr><td>${t('Hisobot')}</td><td>${b.completion_report}</td></tr>` : ''}</table>`;
}

async function bookingDetail({ params }) {
  const [{ booking: b }, cat] = await Promise.all([get(`/api/bookings/${params.id}`), loadCatalog()]);
  const canCancel = ['pending', 'accepted'].includes(b.status);
  const q = { total: b.price_total, lines: b.price_breakdown };
  return { title: `№${b.id}`, html: html`<div class="row gap"><a class="btn ghost sm" href="#/customer/bookings">← ${t('Orqaga')}</a></div>
    <div class="row between wrap"><h1>№${b.id} · ${loc(b, 'service_name')}</h1>${statusBadge(b.status)}</div>
    <div class="grid two-col"><div>
      <div class="card">${detailTable(b)}</div>
      ${b.status === 'completed' ? reviewBlock(b) : ''}
      <div class="card"><h3>${t('Narx')}</h3>${quoteTable(q, cat.extras)}</div></div>
    <div>
      <div class="card">${b.cleaner ? html`<h3>${t('Tozalovchi')}</h3><div class="row gap"><div class="avatar big">${b.cleaner.full_name[0]}</div><div><b>${b.cleaner.full_name}</b>${b.cleaner.rating ? html`<div class="stars">${stars(b.cleaner.rating)} ${b.cleaner.rating} <small>(${b.cleaner.rating_count})</small></div>` : ''}${b.cleaner.phone ? html`<div><a href="tel:${b.cleaner.phone}">📞 ${b.cleaner.phone}</a></div>` : ''}</div></div>
        <a class="btn block" href="#/chat/${b.id}">💬 ${t('Chat')}</a>` : html`<h3>${t('Tozalovchi')}</h3><p class="muted">${t("Hududingizdagi tozalovchilarga taklif yuborildi. Birinchi qabul qilgan biriktiriladi.")}</p>`}</div>
      <div class="card"><h3>${t('Holat tarixi')}</h3>${timeline(b.events)}</div>
      <div class="row gap wrap">
        ${b.status === 'completed' && !b.confirmed_at ? html`<button class="btn" data-act="confirm-work" data-id="${b.id}">✓ ${t('Ish yaxshi bajarildi')}</button>` : ''}
        ${canCancel ? html`<button class="btn ghost danger-t" data-act="cancel-open" data-id="${b.id}" data-status="${b.status}" data-when="${b.scheduled_at}" data-paid="${b.payment_status}" data-method="${b.payment_method}">${t('Bekor qilish')}</button>` : ''}
        ${b.cleaner && !b.complaint ? html`<button class="btn ghost" data-act="complain-open" data-id="${b.id}">⚑ ${t('Shikoyat')}</button>` : ''}
        ${b.complaint ? html`<span class="badge">${t('Shikoyat')}: ${t({ open: 'ochiq', in_review: "ko'rib chiqilmoqda", resolved: 'hal qilindi', rejected: 'rad etildi' }[b.complaint.status])}</span>` : ''}
      </div>
      ${b.complaint?.resolution ? html`<div class="card"><b>${t('Administrator qarori')}:</b> ${b.complaint.resolution}</div>` : ''}</div></div>` };
}

const reviewBlock = (b) => b.review ? html`<div class="card"><h3>${t('Sizning bahoyingiz')}</h3><div class="stars">${stars(b.review.rating)}</div>${b.review.comment ? html`<p>${b.review.comment}</p>` : ''}</div>`
  : html`<form data-form="review" data-id="${b.id}" class="card form"><h3>${t('Ishni baholang')}</h3>
    <div class="rate">${[5, 4, 3, 2, 1].map((n) => html`<input type="radio" id="r${n}" name="rating" value="${n}" required><label for="r${n}" title="${n}">★</label>`)}</div>
    <label class="field"><span>${t('Fikringiz')}</span><textarea name="comment" maxlength="1000" rows="3"></textarea></label>
    <label class="check"><input type="checkbox" name="publish_ok"> <span>${t("Sharhimni saytda (ismimning bosh harfi bilan) ko'rsatishga roziman")}</span></label>
    <p class="form-err" hidden></p><button class="btn" type="submit">${t('Yuborish')}</button></form>`;

forms.review = async (form) => {
  const d = formData(form);
  await post(`/api/bookings/${form.dataset.id}/review`, { rating: +d.rating, comment: d.comment || undefined, publish_ok: !!d.publish_ok });
  toast(t('Rahmat! Bahoyingiz qabul qilindi')); refresh();
};
act['confirm-work'] = async (el) => { await post(`/api/bookings/${el.dataset.id}/confirm`); toast(t('Tasdiqlandi')); refresh(); };
act['cancel-open'] = async (el) => {
  const cat = await loadCatalog();
  const hrs = cat.settings.booking.free_cancel_hours;
  const late = el.dataset.status === 'accepted' && (new Date(el.dataset.when.replace(' ', 'T') + '+05:00') - Date.now()) / 3600000 < hrs;
  const online = el.dataset.method === 'test_card' && el.dataset.paid === 'paid';
  modal(html`<form data-form="cancel" data-id="${el.dataset.id}" class="form"><h3>${t('Buyurtmani bekor qilasizmi?')}</h3>
    ${late ? html`<p class="warn-box">${t('Ishga {n} soatdan kam qolgan: onlayn to\'langan summaning 50% qaytariladi.', { n: hrs })}</p>` : online ? html`<p class="ok-box">${t("To'langan summa to'liq qaytariladi.")}</p>` : ''}
    <label class="field"><span>${t('Sabab (ixtiyoriy)')}</span><textarea name="reason" maxlength="300" rows="2"></textarea></label><p class="form-err" hidden></p>
    <div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Yo\'q')}</button><button class="btn danger" type="submit">${t('Ha, bekor qilish')}</button></div></form>`);
};
forms.cancel = async (form) => {
  const d = formData(form);
  const r = await post(`/api/bookings/${form.dataset.id}/cancel`, { reason: d.reason || undefined });
  closeModal(); toast(r.refunded ? `${t('Bekor qilindi')}. ${t('Qaytarildi')}: ${money(r.refunded)}` : t('Bekor qilindi')); refresh();
};
act['complain-open'] = (el) => modal(html`<form data-form="complain" data-id="${el.dataset.id}" class="form"><h3>${t('Shikoyat yozish')}</h3>
  <label class="field"><span>${t('Nima bo\'ldi?')}</span><textarea name="reason" required minlength="10" maxlength="1000" rows="4"></textarea></label><p class="form-err" hidden></p>
  <div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn" type="submit">${t('Yuborish')}</button></div></form>`);
forms.complain = async (form) => { await post(`/api/bookings/${form.dataset.id}/complaint`, formData(form)); closeModal(); toast(t("Shikoyat yuborildi. Administrator ko'rib chiqadi")); refresh(); };

async function addresses() {
  const [r, cat] = await Promise.all([get('/api/addresses'), loadCatalog()]);
  return { title: t('Manzillarim'), html: html`<h1>${t('Manzillarim')}</h1>
    ${r.items.map((a) => html`<div class="card row-card"><div><b>${a.label}</b><small>${loc(a, 'area_name')} · ${a.street}${a.apartment ? ', ' + a.apartment : ''}</small>${a.notes ? html`<small>${a.notes}</small>` : ''}</div><div class="row gap"><button class="btn ghost sm" data-act="addr-edit" data-id="${a.id}">${t('Tahrirlash')}</button><button class="btn ghost sm danger-t" data-act="addr-del" data-id="${a.id}">${t("O'chirish")}</button></div></div>`)}
    ${r.items.length ? '' : empty(t("Saqlangan manzil yo'q"))}
    <button class="btn" data-act="addr-edit" data-id="0">+ ${t("Manzil qo'shish")}</button>`, mount: () => { window.__addr = r.items; } };
}
act['addr-edit'] = async (el) => {
  const cat = await loadCatalog();
  const a = (window.__addr || []).find((x) => x.id === +el.dataset.id) || { label: '', street: '', apartment: '', notes: '', area_id: cat.areas[0].id };
  modal(html`<form data-form="addr" data-id="${a.id || 0}" class="form"><h3>${a.id ? t('Manzilni tahrirlash') : t("Manzil qo'shish")}</h3>
    <label class="field"><span>${t('Nomi')}</span><input name="label" value="${a.label}" required maxlength="40"></label>
    <label class="field"><span>${t('Tuman')}</span><select name="area_id">${cat.areas.map((x) => html`<option value="${x.id}" ${x.id === a.area_id ? 'selected' : ''}>${loc(x)}</option>`)}</select></label>
    <label class="field"><span>${t("Ko'cha va uy")}</span><input name="street" value="${a.street}" required minlength="3" maxlength="160"></label>
    <div class="two"><label class="field"><span>${t('Xonadon / ofis')}</span><input name="apartment" value="${a.apartment || ''}" maxlength="40"></label><label class="field"><span>${t("Qo'shimcha")}</span><input name="notes" value="${a.notes || ''}" maxlength="300"></label></div>
    <p class="form-err" hidden></p><div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn" type="submit">${t('Saqlash')}</button></div></form>`);
};
forms.addr = async (form) => {
  const d = formData(form);
  const body = { label: d.label, area_id: +d.area_id, street: d.street, apartment: d.apartment || undefined, notes: d.notes || undefined };
  if (+form.dataset.id) await put(`/api/addresses/${form.dataset.id}`, body); else await post('/api/addresses', body);
  closeModal(); toast(t('Saqlandi')); refresh();
};
act['addr-del'] = async (el) => { if (await confirmBox(t("Manzil o'chirilsinmi?"), "O'chirish")) { await del(`/api/addresses/${el.dataset.id}`); refresh(); } };

const R = ['customer'];
export const customerRoutes = [
  { path: '/customer', roles: R, render: dashboard },
  { path: '/customer/bookings', roles: R, render: bookings },
  { path: '/customer/bookings/:id', roles: R, render: bookingDetail },
  { path: '/customer/addresses', roles: R, render: addresses },
];
