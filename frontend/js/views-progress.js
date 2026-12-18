// Buyurtma jarayoni: holat chizig'i, jonli tozalash ro'yxati, oldin/keyin suratlari, chek, qayta buyurtma.
import { act, inputs, refresh } from './bus.js';
import { ApiError, del, fmtStamp, get, go, html, icon, loadCatalog, loc, modal, post, shrinkImage, t, toast, api } from './core.js';
import { compare, ring } from './ui.js';
import { quoteTable } from './views-public.js';

let current = null;      // sahifadagi buyurtma: { b, role }
let poll = null;

// ---------- Tozalash ro'yxati ----------
const taskText = () => ({
  dust: t('Chang artish'), floors: t('Polni yuvish'), kitchen: t('Oshxonani tozalash'), bathroom: t('Hammomni tozalash'), trash: t('Axlatni chiqarish'),
  corners: t('Burchaklar va plintuslar'), behind_furniture: t('Mebel orqasi'), kitchen_grease: t("Oshxonadagi yog' dog'lari"), bathroom_limescale: t("Hammomdagi ohak dog'lari"),
  construction_dust: t('Qurilish changi'), paint_cement: t("Bo'yoq va sement izlari"), windows: t('Derazalar'), cabinets_inside: t('Shkaf ichlari'),
  desks: t('Ish stollari'), common_areas: t('Umumiy zonalar'), toilets: t('Sanitar xonalar'),
});
const taskLabel = (task, b, texts) => {
  if (!task.key.startsWith('extra:')) return texts[task.key] || task.key;
  const e = (b.extras || []).find((x) => x.slug === task.key.slice(6));
  return e ? loc(e) : task.key.slice(6);
};

export const liveCard = (b, role) => {
  if (!b.tasks?.length) return '';
  const p = b.progress, pct = Math.round((p.done / p.total) * 100), texts = taskText();
  const interactive = role === 'cleaner' && b.status === 'in_progress';
  const note = role === 'cleaner' ? (b.status === 'in_progress' ? '' : t("Ro'yxat ish boshlangandan keyin belgilanadi")) : b.status === 'completed' ? '' : t("Ish boshlanganda ro'yxat jonli yangilanadi");
  return html`<div class="card live" id="live-card"><div class="live-head"><div><h3>${t('Tozalash jarayoni')}</h3>${b.status === 'in_progress' ? html`<span class="live-pill"><i></i>${t('Jonli')}</span>` : ''}</div>${ring(pct, `${p.done}/${p.total}`)}</div>
    <ul class="tasks">${b.tasks.map((k) => html`<li class="${k.done ? 'done' : ''}"><label class="task"><input type="checkbox" ${k.done ? 'checked' : ''} ${interactive ? '' : 'disabled'} data-change="task-toggle" data-id="${b.id}" data-key="${k.key}"><span class="box">${icon('check', 14)}</span><span>${taskLabel(k, b, texts)}</span></label></li>`)}</ul>
    ${note ? html`<small>${note}</small>` : ''}</div>`;
};
const paint = (id, markup) => { const el = document.getElementById(id); if (el) el.outerHTML = markup.s; };
inputs['task-toggle'] = async (el) => {
  try {
    const r = await post(`/api/bookings/${el.dataset.id}/tasks/${encodeURIComponent(el.dataset.key)}`, { done: el.checked });
    Object.assign(current.b, { tasks: r.tasks, progress: r.progress });
    paint('live-card', liveCard(current.b, current.role));
  } catch (e) {
    el.checked = !el.checked;
    toast(e instanceof ApiError ? e.message : t('Xatolik yuz berdi'), 'bad');
  }
};

// ---------- Suratlar ----------
const photoUrl = (id) => `/api/booking-photos/${id}`;
const imgTag = (p, alt) => html`<picture class="photo"><img src="${photoUrl(p.id)}" alt="${alt}"></picture>`;
export const photosCard = (b, role) => {
  const canEdit = role === 'cleaner' && ['accepted', 'in_progress'].includes(b.status);
  const photos = b.photos || [], before = photos.filter((p) => p.kind === 'before'), after = photos.filter((p) => p.kind === 'after');
  if (!canEdit && !photos.length) return role === 'customer' && ['pending', 'accepted', 'in_progress'].includes(b.status)
    ? html`<div class="card" id="photos-card"><h3>${t('Foto-hisobot')}</h3><p class="muted">${t('Tozalovchi suratlarni ish davomida yuklaydi')}</p></div>` : '';
  const section = (kind, label, list) => html`<div class="ph-sec"><div class="row between wrap"><h4>${label}</h4>
      ${canEdit && list.length < 6 ? html`<label class="btn ghost sm file-btn">${icon('camera', 16)}<span>${t("Surat qo'shish")}</span><input type="file" class="sr-only" accept="image/*" data-change="photo-upload" data-id="${b.id}" data-kind="${kind}" aria-label="${label}"></label>` : ''}</div>
    ${list.length ? html`<div class="thumbs">${list.map((p) => html`<div class="thumb"><button type="button" data-act="photo-open" data-src="${photoUrl(p.id)}" aria-label="${t('Suratni kattalashtirish')}"><img src="${photoUrl(p.id)}" alt="${label}" loading="lazy" width="160" height="160"></button>
      ${canEdit ? html`<button type="button" class="thumb-x" data-act="photo-del" data-id="${b.id}" data-pid="${p.id}" aria-label="${t("O'chirish")}">×</button>` : ''}</div>`)}</div>` : html`<p class="muted ph-empty">${t("Hali surat yo'q")}</p>`}</div>`;
  return html`<div class="card" id="photos-card"><h3>${t('Foto-hisobot')}</h3>
    ${before.length && after.length ? html`<div class="ph-compare">${compare(imgTag(before[0], t('Oldin')), imgTag(after[after.length - 1], t('Keyin')), { before: t('Oldin'), after: t('Keyin'), aria: t('Oldin va keyin suratlarini solishtirish') })}</div>` : ''}
    ${section('before', t('Oldin'), before)}${section('after', t('Keyin'), after)}</div>`;
};
async function reloadPhotos() {
  const { booking: nb } = await get(`/api/bookings/${current.b.id}`);
  current.b.photos = nb.photos;
  paint('photos-card', photosCard(current.b, current.role));
}
inputs['photo-upload'] = async (el) => {
  const file = el.files[0];
  if (!file) return;
  el.value = '';
  const button = el.closest('label'), label = button.querySelector('span'), idle = label.textContent;
  button.classList.add('busy'); label.textContent = t('Yuklanmoqda…');
  try {
    const body = await shrinkImage(file);
    await api(`/api/bookings/${el.dataset.id}/photos?kind=${el.dataset.kind}`, { method: 'POST', body });
    toast(t('Surat yuklandi'));
    await reloadPhotos();
  } catch (e) {
    toast(e instanceof ApiError ? e.message : t('Xatolik yuz berdi'), 'bad');
    button.classList.remove('busy'); label.textContent = idle;
  }
};
act['photo-open'] = (el) => modal(html`<img class="lightbox" src="${el.dataset.src}" alt="">`, { wide: true });
act['photo-del'] = async (el) => {
  try { await del(`/api/bookings/${el.dataset.id}/photos/${el.dataset.pid}`); toast(t("Surat o'chirildi")); await reloadPhotos(); }
  catch (e) { toast(e instanceof ApiError ? e.message : t('Xatolik yuz berdi'), 'bad'); }
};

// ---------- Holat chizig'i va qolgan vaqt ----------
const STEPS = [['plus', 'Buyurtma yaratildi', 'created'], ['user', 'Tozalovchi qabul qildi', 'accepted'], ['bolt', 'Bajarilmoqda', 'started'], ['check', 'Yakunlandi', 'completed'], ['star', 'Tasdiqlandi', 'confirmed']];
const when = (s) => Date.parse(s.replace(' ', 'T') + '+05:00');         // server vaqti — Toshkent (UTC+5)
export const etaText = (s) => {
  const ms = when(s) - Date.now();
  if (ms <= 0) return t('Vaqti keldi');
  const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return `${d ? `${d} ${t('kun')} ` : ''}${h || d ? `${h} ${t('soat')} ` : ''}${m % 60} ${t('daq')}`.trim();
};
setInterval(() => document.querySelectorAll('[data-eta]').forEach((el) => { el.textContent = etaText(el.dataset.eta); }), 30000);

export const tracker = (b) => {
  if (b.status === 'cancelled') return '';
  const reached = [true, b.status !== 'pending', ['in_progress', 'completed'].includes(b.status), b.status === 'completed', !!b.confirmed_at];
  const at = (type) => (b.events || []).find((e) => e.type === type)?.created_at;
  const now = reached.lastIndexOf(true) + 1;
  return html`<div class="card track-card" id="tracker"><ol class="track">${STEPS.map(([ic, label, ev], i) => html`<li class="${reached[i] ? 'done' : i === now ? 'next' : ''}"><span class="dot">${icon(ic, 16)}</span><b>${t(label)}</b><small>${at(ev) ? fmtStamp(at(ev)) : ''}</small></li>`)}</ol>
    ${['pending', 'accepted'].includes(b.status) ? html`<p class="eta">${icon('clock', 16)} ${t('Boshlanishiga')}: <b data-eta="${b.scheduled_at}">${etaText(b.scheduled_at)}</b></p>` : ''}</div>`;
};

/** Mijoz sahifasida holat o'zgarishini o'zi kuzatadi (har 10 soniyada). */
export function watch(b, role) {
  current = { b, role };
  clearInterval(poll);
  if (role !== 'customer' || !['pending', 'accepted', 'in_progress'].includes(b.status)) return;
  poll = setInterval(async () => {
    if (!document.getElementById('tracker')) return clearInterval(poll);
    if (document.hidden) return;
    try {
      const { booking: nb } = await get(`/api/bookings/${b.id}`);
      if (nb.status !== current.b.status || !!nb.cleaner !== !!current.b.cleaner) return refresh();
      current.b = nb;
      paint('live-card', liveCard(nb, role));
      paint('photos-card', photosCard(nb, role));
    } catch { /* tarmoq yo'q: keyingi safar */ }
  }, 10000);
}

// ---------- Chek va qayta buyurtma ----------
act['receipt-open'] = async (el) => {
  const [{ booking: b }, cat] = await Promise.all([get(`/api/bookings/${el.dataset.id}`), loadCatalog()]);
  modal(html`<div class="receipt"><div class="receipt-head"><b class="logo-text">SARANJOM</b><span>${t('Chek')} №${b.id}</span></div>
    <table class="mini"><tr><td>${t('Sana')}</td><td>${fmtStamp(b.created_at)}</td></tr><tr><td>${t('Xizmat')}</td><td>${loc(b, 'service_name')}</td></tr>
      <tr><td>${t('Hudud')}</td><td>${loc(b, 'area_name')}</td></tr>${b.address ? html`<tr><td>${t('Manzil')}</td><td>${b.address.street}${b.address.apartment ? ', ' + b.address.apartment : ''}</td></tr>` : ''}
      ${b.cleaner ? html`<tr><td>${t('Tozalovchi')}</td><td>${b.cleaner.full_name}</td></tr>` : ''}<tr><td>${t("To'lov")}</td><td>${t({ cash: 'Naqd', test_card: 'Sinov karta' }[b.payment_method])} · ${t({ unpaid: "To'lanmagan", paid: "To'langan", refunded: 'Qaytarilgan' }[b.payment_status])}</td></tr></table>
    ${quoteTable({ total: b.price_total, lines: b.price_breakdown }, cat.extras)}
    <p class="muted center">${t('Rahmat, SARANJOM tanlaganingiz uchun!')}</p>
    <div class="row end gap no-print"><button type="button" class="btn ghost" data-act="modal-close">${t('Yopish')}</button><button type="button" class="btn" data-act="print">${icon('print', 18)} ${t('Chop etish')}</button></div></div>`, { wide: true });
};
act.print = () => window.print();
act.rebook = async (el) => {
  const { booking: b } = await get(`/api/bookings/${el.dataset.id}`);
  go(`/order?service=${b.service_id}&rooms=${b.rooms}&baths=${b.bathrooms}&area=${b.area_id}&extras=${(b.extras || []).map((e) => e.slug).join(',')}`);
};
