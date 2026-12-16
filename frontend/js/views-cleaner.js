// Tozalovchi kabineti: panel, takliflar, ishlar, profil, sharhlar.
import { act, forms, inputs, refresh } from './bus.js';
import { ApiError, closeModal, confirmBox, fmtDate, fmtMin, formData, get, go, html, loadCatalog, loc, modal, money, patch, post, stars, state, statusBadge, t, toast, PAY, PAYSTATE } from './core.js';
import { bookingRow, empty, extrasText, timeline } from './views-shared.js';

const pendingBox = (p) => html`<div class="card ${p.status === 'rejected' ? 'warn-box' : ''}"><h2>${p.status === 'rejected' ? t('Arizangiz rad etildi') : t('Arizangiz ko\'rib chiqilmoqda')}</h2>
  <p>${p.status === 'rejected' ? `${t('Sabab')}: ${p.reject_reason || '—'}` : t("Administrator arizani tekshirgach, takliflar ochiladi. Bu odatda 1 ish kuni ichida.")}</p>
  <a class="btn ghost" href="#/cleaner/profile">${t('Profilni to\'ldirish')}</a></div>`;

async function dashboard() {
  const d = await get('/api/cleaner/dashboard');
  if (!d.profile || d.profile.status !== 'approved') return { title: t('Bosh sahifa'), html: html`<h1>${t('Salom')}, ${state.user.full_name.split(' ')[0]}!</h1>${d.profile ? pendingBox(d.profile) : ''}` };
  const c = d.counts;
  return { title: t('Bosh sahifa'), html: html`<div class="row between wrap"><h1>${t('Salom')}, ${state.user.full_name.split(' ')[0]}!</h1>
    <label class="switch"><input type="checkbox" data-change="avail" ${d.profile.is_available ? 'checked' : ''}><span>${t('Ish qabul qilaman')}</span></label></div>
    <div class="kpis"><a class="kpi" href="#/cleaner/offers"><b>${c.offers}</b><span>${t('Yangi takliflar')}</span></a><a class="kpi" href="#/cleaner/jobs"><b>${c.upcoming}</b><span>${t('Kutilayotgan ishlar')}</span></a>
      <div class="kpi"><b>${money(d.earnings.month)}</b><span>${t('Shu oy daromadi')}</span></div><div class="kpi"><b>${d.rating.avg ? d.rating.avg + ' ★' : '—'}</b><span>${t('Reyting')} (${d.rating.n})</span></div></div>
    <h2>${t('Bugungi ishlar')}</h2>${d.today.length ? d.today.map((b) => bookingRow(b, `/cleaner/jobs/${b.id}`, `${b.customer?.full_name || ''}`)) : empty(t("Bugun ishlar yo'q"))}
    <p class="muted">${t('Jami topilgan')}: ${money(d.earnings.total)} · ${c.completed} ${t('ta ish')}</p>` };
}
inputs.avail = async (el) => { await patch('/api/cleaner/profile', { is_available: el.checked }); toast(el.checked ? t('Takliflar yoqildi') : t("Takliflar o'chirildi")); };

async function offers() {
  let r;
  try { r = await get('/api/cleaner/offers'); } catch (e) { if (e instanceof ApiError && e.status === 403) return { html: html`<h1>${t('Takliflar')}</h1><div class="card warn-box">${e.message}</div>` }; throw e; }
  return { title: t('Takliflar'), html: html`<h1>${t('Takliflar')}</h1><p class="muted">${t("Hududingizdagi yangi buyurtmalar. Manzil va mijoz ma'lumotlari qabul qilgandan keyin ochiladi.")}</p>
    ${r.items.length ? r.items.map((b) => html`<div class="card offer"><div class="row between wrap"><div><b>${loc(b, 'service_name')} · ${loc(b, 'area_name')}</b><small>${fmtDate(b.scheduled_at)} · ${fmtMin(b.duration_min)} · ${b.rooms} ${t('xona')}, ${b.bathrooms} ${t('hammom')}</small>${b.extras.length ? html`<small>${t("Qo'shimcha")}: ${extrasText(b)}</small>` : ''}</div>
      <div class="right"><b class="big">${money(b.price)}</b><small>${t('sizning ulushingiz')}</small></div></div>
      ${b.conflict ? html`<p class="warn-box">${t('Bu vaqtda sizda boshqa ish bor')}</p>` : ''}
      <div class="row end"><button class="btn" data-act="accept" data-id="${b.id}" ${b.conflict ? 'disabled' : ''}>${t('Qabul qilish')}</button></div></div>`) : empty(t("Hozircha yangi takliflar yo'q. Profilda hududlaringizni tekshiring"), html`<a class="btn ghost" href="#/cleaner/profile">${t('Profil')}</a>`)}` };
}
act.accept = async (el) => {
  try { const r = await post(`/api/bookings/${el.dataset.id}/accept`); toast(t('Buyurtma sizga biriktirildi')); go(`/cleaner/jobs/${r.booking.id}`); }
  catch (e) { if (e instanceof ApiError && [404, 409].includes(e.status)) { toast(t('Bu buyurtmani boshqa tozalovchi qabul qildi yoki u endi mavjud emas'), 'bad'); refresh(); return; } throw e; }
};

async function jobs({ query }) {
  const group = query.get('g') || 'active';
  const r = await get(`/api/bookings?group=${group}`);
  return { title: t('Ishlarim'), html: html`<h1>${t('Ishlarim')}</h1><div class="tabs"><a href="#/cleaner/jobs?g=active" class="${group === 'active' ? 'on' : ''}">${t('Kutilayotgan')}</a><a href="#/cleaner/jobs?g=past" class="${group === 'past' ? 'on' : ''}">${t('Tarix')}</a></div>
    ${r.items.length ? r.items.map((b) => bookingRow(b, `/cleaner/jobs/${b.id}`, b.customer?.full_name || '')) : empty(t("Ishlar yo'q"))}` };
}

async function jobDetail({ params }) {
  const { booking: b } = await get(`/api/bookings/${params.id}`);
  return { title: `№${b.id}`, html: html`<div class="row gap"><a class="btn ghost sm" href="#/cleaner/jobs">← ${t('Orqaga')}</a></div>
    <div class="row between wrap"><h1>№${b.id} · ${loc(b, 'service_name')}</h1>${statusBadge(b.status)}</div>
    <div class="grid two-col"><div><div class="card"><table class="mini">
      <tr><td>${t('Vaqt')}</td><td>${fmtDate(b.scheduled_at)} (${fmtMin(b.duration_min)})</td></tr><tr><td>${t('Hudud')}</td><td>${loc(b, 'area_name')}</td></tr>
      ${b.address ? html`<tr><td>${t('Manzil')}</td><td>${b.address.street}${b.address.apartment ? ', ' + b.address.apartment : ''}${b.address.notes ? html`<br><small>${b.address.notes}</small>` : ''}</td></tr>` : ''}
      <tr><td>${t('Xonalar / hammomlar')}</td><td>${b.rooms} / ${b.bathrooms}</td></tr>${b.extras.length ? html`<tr><td>${t("Qo'shimcha")}</td><td>${extrasText(b)}</td></tr>` : ''}
      ${b.note ? html`<tr><td>${t('Izoh')}</td><td>${b.note}</td></tr>` : ''}<tr><td>${t("To'lov")}</td><td>${t(PAY[b.payment_method])} · ${t(PAYSTATE[b.payment_status])}</td></tr>
      <tr class="total"><td>${t('Sizning ulushingiz')}</td><td>${money(b.cleaner_payout)}</td></tr></table>
      ${b.payment_method === 'cash' && b.payment_status === 'unpaid' ? html`<p class="muted">💵 ${t("Naqd to'lov ish tugagach mijozdan olinadi")}</p>` : ''}</div>
      ${b.review ? html`<div class="card"><h3>${t('Mijoz bahosi')}</h3><div class="stars">${stars(b.review.rating)}</div><p>${b.review.comment || ''}</p></div>` : ''}</div>
    <div>${b.customer ? html`<div class="card"><h3>${t('Mijoz')}</h3><b>${b.customer.full_name}</b>${b.customer.phone ? html`<div><a href="tel:${b.customer.phone}">📞 ${b.customer.phone}</a></div>` : ''}<a class="btn block" href="#/chat/${b.id}">💬 ${t('Chat')}</a></div>` : ''}
      <div class="card"><h3>${t('Holat tarixi')}</h3>${timeline(b.events)}</div>
      <div class="row gap wrap">
        ${b.status === 'accepted' ? html`<button class="btn" data-act="job-start" data-id="${b.id}">▶ ${t('Ishni boshlash')}</button><button class="btn ghost" data-act="job-release" data-id="${b.id}">${t('Voz kechish')}</button>` : ''}
        ${b.status === 'in_progress' ? html`<button class="btn" data-act="job-complete" data-id="${b.id}">✓ ${t('Ishni yakunlash')}</button>` : ''}
        ${!b.complaint && ['accepted', 'in_progress', 'completed'].includes(b.status) ? html`<button class="btn ghost" data-act="complain-open" data-id="${b.id}">⚑ ${t('Shikoyat')}</button>` : ''}</div></div></div>` };
}
act['job-start'] = async (el) => { await post(`/api/bookings/${el.dataset.id}/start`); toast(t('Ish boshlandi')); refresh(); };
act['job-release'] = async (el) => { if (await confirmBox(t("Bu ishdan voz kechasizmi? U boshqa tozalovchilarga ochiladi."), 'Ha')) { await post(`/api/bookings/${el.dataset.id}/release`); toast(t('Bajarildi')); go('/cleaner/jobs'); } };
act['job-complete'] = (el) => modal(html`<form data-form="complete" data-id="${el.dataset.id}" class="form"><h3>${t('Ishni yakunlash')}</h3>
  <label class="field"><span>${t('Qisqa hisobot (ixtiyoriy)')}</span><textarea name="report" maxlength="1000" rows="3" placeholder="${t('Nima qilindi, mijozga eslatma...')}"></textarea></label><p class="form-err" hidden></p>
  <div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn" type="submit">${t('Yakunlash')}</button></div></form>`);
forms.complete = async (form) => { const d = formData(form); await post(`/api/bookings/${form.dataset.id}/complete`, { report: d.report || undefined }); closeModal(); toast(t('Ish yakunlandi')); refresh(); };

async function profile() {
  const [d, cat] = await Promise.all([get('/api/cleaner/dashboard'), loadCatalog()]);
  const p = d.profile || {};
  const areaIds = new Set(p.area_ids || []);
  return { title: t('Profil'), html: html`<h1>${t('Tozalovchi profili')}</h1>${p.status && p.status !== 'approved' ? pendingBox(p) : ''}
    <form data-form="cleaner-profile" class="card form">
      <label class="field"><span>${t('Tajriba (yil)')}</span><input name="experience_years" type="number" min="0" max="60" value="${p.experience_years ?? 0}"></label>
      <label class="field"><span>${t('O\'zingiz haqingizda')}</span><textarea name="bio" maxlength="600" rows="4">${p.bio || ''}</textarea></label>
      <h3>${t('Ishlaydigan tumanlar')}</h3><div class="extras">${cat.areas.map((a) => html`<label class="check ex"><input type="checkbox" name="area_ids" value="${a.id}" ${areaIds.has(a.id) ? 'checked' : ''}> <span>${loc(a)}</span></label>`)}</div>
      <label class="check"><input type="checkbox" name="show_publicly" ${p.show_publicly ? 'checked' : ''}> <span>${t("Bosh sahifada profilimni ko'rsatish")}</span></label>
      <label class="check"><input type="checkbox" name="is_available" ${p.is_available ? 'checked' : ''}> <span>${t('Hozir yangi ishlarni qabul qilaman')}</span></label>
      <p class="form-err" hidden></p><button class="btn" type="submit">${t('Saqlash')}</button></form>` };
}
forms['cleaner-profile'] = async (form) => {
  const ids = [...form.querySelectorAll('input[name="area_ids"]:checked')].map((x) => +x.value);
  await patch('/api/cleaner/profile', { experience_years: +form.elements.experience_years.value || 0, bio: form.elements.bio.value, area_ids: ids,
    show_publicly: form.elements.show_publicly.checked, is_available: form.elements.is_available.checked });
  toast(t('Saqlandi')); refresh();
};

async function reviews() {
  const r = await get('/api/cleaner/reviews');
  return { title: t('Sharhlar'), html: html`<h1>${t('Mening sharhlarim')}</h1>${r.items.length ? r.items.map((x) => html`<div class="card"><div class="stars">${stars(x.rating)}</div><p>${x.comment || html`<span class="muted">${t('Izohsiz baho')}</span>`}</p><small class="muted">№${x.booking_id}</small></div>`) : empty(t("Hali sharhlar yo'q"))}` };
}

const R = ['cleaner'];
export const cleanerRoutes = [
  { path: '/cleaner', roles: R, render: dashboard },
  { path: '/cleaner/offers', roles: R, render: offers },
  { path: '/cleaner/jobs', roles: R, render: jobs },
  { path: '/cleaner/jobs/:id', roles: R, render: jobDetail },
  { path: '/cleaner/profile', roles: R, render: profile },
  { path: '/cleaner/reviews', roles: R, render: reviews },
];
