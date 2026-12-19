// Tozalovchi kabineti: panel, takliflar, ishlar, profil, sharhlar.
import { act, forms, inputs, refresh } from './bus.js';
import { ApiError, closeModal, confirmBox, del, fmtDate, fmtMin, formData, get, go, html, icon, loadCatalog, loc, modal, money, patch, post, put, shrinkImage, stars, state, statusBadge, t, toast, PAY, PAYSTATE } from './core.js';
import { DOC_LABELS, banner, bookingRow, empty, extrasText, timeline } from './views-shared.js';
import { liveCard, photosCard, tracker, watch } from './views-progress.js';
import { levelCard, monthlyChart, ratingDist } from './ui.js';
import { mountTrack, stopShare, trackCard } from './views-track.js';

// Ariza holati: qaysi qadam bajarilgan, hozir nima kutilyapti
const pendingBox = (p, docs) => {
  const rejected = p.status === 'rejected';
  const hasId = docs.some((d) => d.kind === 'id_card');
  const steps = [[t('Ariza yuborildi'), 'done'], [t('Shaxsni tasdiqlovchi hujjat yuklandi'), hasId ? 'done' : rejected ? '' : 'on'],
    [t("Administrator ko'rib chiqadi"), rejected ? 'done' : hasId ? 'on' : ''], [rejected ? t('Ariza rad etildi') : t('Natija'), rejected ? 'bad' : '']];
  return html`<div class="card"><h2>${rejected ? t('Arizangiz rad etildi') : t('Arizangiz ko\'rib chiqilmoqda')}</h2>
  <ol class="checklist">${steps.map(([label, cls]) => html`<li class="${cls}">${label}</li>`)}</ol>
  <p class="${rejected ? 'warn-box' : 'muted'}">${rejected ? `${t('Sabab')}: ${p.reject_reason || '—'}` : t("Administrator arizani tekshirgach, takliflar ochiladi. Bu odatda 1 ish kuni ichida.")}</p>
  <div class="row gap wrap"><a class="btn ghost" href="#/cleaner/profile">${t('Profilni to\'ldirish')}</a>${rejected ? html`<button class="btn" data-act="reapply">${t('Qayta ariza topshirish')}</button>` : ''}</div></div>`;
};
act.reapply = async () => { await post('/api/cleaner/reapply'); toast(t('Ariza qayta yuborildi')); refresh(); };

const documentsCard = (docs) => html`<div class="card"><h2>${t('Hujjatlar')}</h2><p class="muted">${t("JPG, PNG, WEBP yoki PDF, 8 MB gacha. Faqat siz va administrator ko'radi.")}</p>
  ${Object.entries(DOC_LABELS).map(([kind, label]) => {
    const d = docs.find((x) => x.kind === kind);
    return html`<div class="row between wrap sess"><div><b>${t(label)}</b><small>${d ? `${t('Yuklandi')} · ${Math.ceil(d.size / 1024)} KB` : t('Yuklanmagan')}</small></div>
      <div class="row gap wrap">${d ? html`<a class="btn ghost sm" href="/api/documents/${d.id}" target="_blank" rel="noopener">${t("Ko'rish")}</a><button type="button" class="btn ghost sm danger-t" data-act="doc-delete" data-kind="${kind}">${t("O'chirish")}</button>` : ''}
      <label class="btn sm file-btn"><span aria-live="polite">${d ? t('Almashtirish') : t('Yuklash')}</span><input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" data-change="doc-upload" data-kind="${kind}" aria-label="${t(label)}"></label></div></div>`;
  })}</div>`;
inputs['doc-upload'] = async (el) => {
  const file = el.files[0];
  if (!file) return;
  el.value = '';
  const button = el.closest('label');
  const label = button.querySelector('span');
  const idle = label.textContent;
  const busy = (on) => { button.classList.toggle('busy', on); el.disabled = on; label.textContent = on ? t('Yuklanmoqda…') : idle; };
  busy(true);
  try {
    const body = await shrinkImage(file);
    if (body.size > 8 * 1024 * 1024) return toast(t('Fayl juda katta (8 MB gacha)'), 'bad');
    await put(`/api/cleaner/documents/${el.dataset.kind}`, body);
    toast(t('Hujjat yuklandi'));
    refresh();
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    toast(e.message, 'bad');
  } finally { busy(false); }
};
act['doc-delete'] = async (el) => {
  if (!(await confirmBox(t("Hujjat o'chirilsinmi?"), "O'chirish"))) return;
  await del(`/api/cleaner/documents/${el.dataset.kind}`);
  refresh();
};

async function dashboard() {
  const d = await get('/api/cleaner/dashboard');
  if (!d.profile || d.profile.status !== 'approved') {
    const docs = d.profile ? (await get('/api/cleaner/documents')).items : [];
    return { title: t('Bosh sahifa'), html: html`<h1>${t('Salom')}, ${state.user.full_name.split(' ')[0]}!</h1>${d.profile ? pendingBox(d.profile, docs) : ''}` };
  }
  const c = d.counts;
  const agreement = await get('/api/agreements/partner');
  const sign = agreement.accepted ? '' : html`<div class="card notice-card"><div><b>${t('Hamkorlik shartnomasini qabul qiling')}</b><p class="muted">${agreement.required ? t("Qabul qilmaguningizcha yangi ish ololmaysiz") : t('Komissiya va hisob-kitob tartibi shu yerda yozilgan')}</p></div><a class="btn" href="#/doc/partner">${t("O'qish va qabul qilish")}</a></div>`;
  return { title: t('Bosh sahifa'), html: html`${sign}${banner('cleaner', `${t('Salom')}, ${state.user.full_name.split(' ')[0]}!`, d.today.length ? t('Bugun {n} ta ishingiz bor', { n: d.today.length }) : c.offers ? t('{n} ta yangi taklif sizni kutyapti', { n: c.offers }) : t("Hozircha yangi taklif yo'q"),
    html`<label class="switch"><input type="checkbox" data-change="avail" ${d.profile.is_available ? 'checked' : ''}><span>${t('Ish qabul qilaman')}</span></label><a class="btn" href="#/cleaner/offers">${t('Takliflar')} (${c.offers})</a>`)}
    <div class="kpis"><a class="kpi" href="#/cleaner/offers"><b>${c.offers}</b><span>${t('Yangi takliflar')}</span></a><button type="button" class="kpi drill" data-drawer="upcoming"><b>${c.upcoming}</b><span>${t('Kutilayotgan ishlar')}</span></button>
      <button type="button" class="kpi drill" data-drawer="earn" data-arg=""><b>${money(d.earnings.month)}</b><span>${t('Shu oy daromadi')}</span></button><button type="button" class="kpi drill" data-drawer="rating" data-arg="all"><b>${d.rating.avg ? d.rating.avg + ' ★' : '—'}</b><span>${t('Reyting')} (${d.rating.n})</span></button></div>
    <div class="grid two-col"><div>
      <h2 class="first">${t('Bugungi ishlar')}</h2>${d.today.length ? d.today.map((b) => bookingRow(b, `/cleaner/jobs/${b.id}`, `${b.customer?.full_name || ''}`)) : empty(t("Bugun ishlar yo'q"), html`<a class="btn ghost" href="#/cleaner/schedule">${icon('calendar', 18)} ${t('Jadvalni ochish')}</a>`)}
      ${monthlyChart(t('Oylik daromad'), d.monthly, 'earn')}
      <p class="muted">${t('Jami topilgan')}: ${money(d.earnings.total)} · ${c.completed} ${t('ta ish')} · <a href="#/cleaner/earnings">${t('Batafsil')} →</a></p></div>
    <div><h2 class="first">${t('Daraja va yutuqlar')}</h2>${levelCard(d.level)}
      <div class="card" data-reveal><div class="row between"><h3>${t('Baholar')}</h3><a class="more" href="#/cleaner/reviews">${t('Hammasi')} →</a></div>${ratingDist(d.rating_dist)}</div></div></div>` };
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
    ${tracker(b)}
    ${trackCard(b)}
    <div class="grid two-col"><div>${liveCard(b, 'cleaner')}${photosCard(b, 'cleaner')}<div class="card"><table class="mini">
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
        ${b.status === 'in_progress' ? html`<button class="btn" data-act="job-complete" data-id="${b.id}" data-open="${b.progress.total - b.progress.done}" data-after="${(b.photos || []).filter((p) => p.kind === 'after').length}">✓ ${t('Ishni yakunlash')}</button>` : ''}
        ${b.status === 'completed' ? html`<a class="btn ghost" href="#/doc/act/${b.id}">${icon('check', 18)} ${t('Dalolatnoma')}</a>` : ''}
        ${!b.complaint && ['accepted', 'in_progress', 'completed'].includes(b.status) ? html`<button class="btn ghost" data-act="complain-open" data-id="${b.id}">⚑ ${t('Shikoyat')}</button>` : ''}</div></div></div>`, mount: () => { watch(b, 'cleaner'); mountTrack(b, 'cleaner'); } };
}
act['job-start'] = async (el) => { await post(`/api/bookings/${el.dataset.id}/start`); toast(t('Ish boshlandi')); refresh(); };
act['job-release'] = async (el) => { if (await confirmBox(t("Bu ishdan voz kechasizmi? U boshqa tozalovchilarga ochiladi."), 'Ha')) { await post(`/api/bookings/${el.dataset.id}/release`); toast(t('Bajarildi')); go('/cleaner/jobs'); } };
act['job-complete'] = (el) => modal(html`<form data-form="complete" data-id="${el.dataset.id}" class="form"><h3>${t('Ishni yakunlash')}</h3>
  ${+el.dataset.open ? html`<p class="warn-box">${t("Ro'yxatning {n} ta bandi belgilanmagan", { n: el.dataset.open })}</p>` : ''}${+el.dataset.after ? '' : html`<p class="info-box">${t('Yakunlashdan oldin "Keyin" suratini yuklash tavsiya etiladi')}</p>`}
  <label class="field"><span>${t('Qisqa hisobot (ixtiyoriy)')}</span><textarea name="report" maxlength="1000" rows="3" placeholder="${t('Nima qilindi, mijozga eslatma...')}"></textarea></label><p class="form-err" hidden></p>
  <div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn" type="submit">${t('Yakunlash')}</button></div></form>`);
forms.complete = async (form) => { const d = formData(form); stopShare(+form.dataset.id); await post(`/api/bookings/${form.dataset.id}/complete`, { report: d.report || undefined }); closeModal(); toast(t('Ish yakunlandi')); refresh(); };

async function profile() {
  const [d, cat, docs] = await Promise.all([get('/api/cleaner/dashboard'), loadCatalog(), get('/api/cleaner/documents')]);
  const p = d.profile || {};
  const areaIds = new Set(p.area_ids || []);
  return { title: t('Profil'), html: html`<h1>${t('Tozalovchi profili')}</h1>${p.status && p.status !== 'approved' ? pendingBox(p, docs.items) : ''}
    <form data-form="cleaner-profile" class="card form">
      <label class="field"><span>${t('Tajriba (yil)')}</span><input name="experience_years" type="number" min="0" max="60" value="${p.experience_years ?? 0}"></label>
      <label class="field"><span>${t('O\'zingiz haqingizda')}</span><textarea name="bio" maxlength="600" rows="4">${p.bio || ''}</textarea></label>
      <h3>${t('Ishlaydigan tumanlar')}</h3><div class="extras">${cat.areas.map((a) => html`<label class="check ex"><input type="checkbox" name="area_ids" value="${a.id}" ${areaIds.has(a.id) ? 'checked' : ''}> <span>${loc(a)}</span></label>`)}</div>
      <label class="check"><input type="checkbox" name="show_publicly" ${p.show_publicly ? 'checked' : ''}> <span>${t("Bosh sahifada profilimni ko'rsatish")}</span></label>
      <label class="check"><input type="checkbox" name="is_available" ${p.is_available ? 'checked' : ''}> <span>${t('Hozir yangi ishlarni qabul qilaman')}</span></label>
      <p class="form-err" hidden></p><button class="btn" type="submit">${t('Saqlash')}</button></form>${documentsCard(docs.items)}` };
}
forms['cleaner-profile'] = async (form) => {
  const ids = [...form.querySelectorAll('input[name="area_ids"]:checked')].map((x) => +x.value);
  await patch('/api/cleaner/profile', { experience_years: +form.elements.experience_years.value || 0, bio: form.elements.bio.value, area_ids: ids,
    show_publicly: form.elements.show_publicly.checked, is_available: form.elements.is_available.checked });
  toast(t('Saqlandi')); refresh();
};

async function reviews() {
  const [r, d] = await Promise.all([get('/api/cleaner/reviews'), get('/api/cleaner/dashboard')]);
  return { title: t('Sharhlar'), html: html`<h1>${t('Mening sharhlarim')}</h1>
    ${d.rating_dist ? html`<div class="card"><div class="row gap wrap"><div class="rate-big"><b>${d.rating.avg || '—'}</b><span class="stars">${stars(d.rating.avg || 0)}</span><small>${d.rating.n} ${t('sharh')}</small></div><div class="grow">${ratingDist(d.rating_dist)}</div></div></div>` : ''}
    ${r.items.length ? r.items.map((x) => html`<div class="card"><div class="stars">${stars(x.rating)}</div><p>${x.comment || html`<span class="muted">${t('Izohsiz baho')}</span>`}</p><small class="muted">№${x.booking_id}</small></div>`) : empty(t('Hali sharhlar yo\'q'))}` };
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
