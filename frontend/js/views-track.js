// Joylashuv: mijoz kuzatuvi, tozalovchining joylashuv ulashishi, manzil nuqtasi va administrator xaritasi.
import { act } from './bus.js';
import { ApiError, del, fmtDate, get, html, icon, loadCatalog, loc, post, raw, state, statusBadge, t, toast } from './core.js';
import { createMap } from './map.js';
import { openByName } from './views-drawers.js';
import { banner } from './views-shared.js';

const districts = (cat) => cat.areas.map((a) => ({ lat: a.lat, lng: a.lng, text: loc(a) }));
const km = (m) => (m < 1000 ? `${m} ${t('m')}` : `${(m / 1000).toFixed(1)} ${t('km')}`);
const live = (b) => ['accepted', 'in_progress'].includes(b.status);

// ---------- buyurtma sahifasidagi xarita (mijoz va tozalovchi) ----------
export const trackCard = (b) => (live(b) ? html`<div class="card live-track" id="track-card" data-id="${b.id}">
    <div class="live-head"><div><h3>${t('Xaritada kuzatish')}</h3><p class="muted track-status" aria-live="polite">${t('Yuklanmoqda…')}</p></div><b class="track-eta"></b></div>
    <div class="map-box"></div>
    <div class="row gap wrap track-actions"></div>
    <p class="muted track-note">${icon('shield', 14)} ${t("Joylashuv faqat shu buyurtma tomonlariga va administratorga ko'rinadi, ish tugagach o'chiriladi.")}</p></div>` : '');

function statusText(tr, role) {
  if (!tr.enabled) return t("Joylashuvni kuzatish administrator tomonidan o'chirilgan");
  if (tr.status === 'on_site') return t('Tozalovchi ish joyida');
  if (!tr.location) return role === 'cleaner' ? t("Yo'lga chiqqaningizda joylashuvni ulashing: mijoz sizni xaritada ko'radi") : t("Tozalovchi yo'lga chiqqanda joylashuvi shu yerda ko'rinadi");
  if (tr.location.stale) return t('Oxirgi signal {n} daqiqa oldin', { n: Math.max(1, Math.round(tr.location.age_s / 60)) });
  return tr.arrived ? t('Tozalovchi yetib keldi') : t("Tozalovchi yo'lda: {d} qoldi", { d: km(tr.distance_m) });
}

let repaintTrack = () => {};

export async function mountTrack(b, role) {
  const card = document.getElementById('track-card');
  if (!card) return;
  const cat = await loadCatalog();
  if (!card.isConnected) return;
  const map = createMap(card.querySelector('.map-box'), { tiles: cat.settings.map.tiles_enabled, labels: districts(cat), label: t('Buyurtma joyi xaritasi') });
  let shape = '', actions = '';

  const paint = async () => {
    const { tracking: tr } = await get(`/api/bookings/${b.id}/tracking`);
    if (!card.isConnected) return;
    const dest = [tr.destination.lat, tr.destination.lng];
    const marks = [{ id: 'dest', lat: dest[0], lng: dest[1], kind: 'home', text: '⌂', label: t('Buyurtma joyi') }];
    const at = tr.location && [tr.location.lat, tr.location.lng];
    if (at) marks.push({ id: 'cleaner', lat: at[0], lng: at[1], kind: `cleaner${tr.location.stale ? ' stale' : ''}`, text: '🧹', label: t('Tozalovchi') });
    map.setMarkers(marks);
    map.setLine(at && tr.status === 'on_way' ? [at, dest] : []);
    const next = at ? 'two' : 'one';
    if (next !== shape) { shape = next; if (at) map.fit([at, dest]); else map.setView(dest, tr.destination.exact ? 15 : 13); }
    card.querySelector('.track-status').textContent = statusText(tr, role);
    card.querySelector('.track-eta').textContent = tr.location && !tr.location.stale && tr.status === 'on_way' && !tr.arrived ? t('~{n} daqiqa', { n: tr.eta_min }) : '';
    const markup = actionsHtml(b, tr, role, cat).s;
    if (markup !== actions) { actions = markup; card.querySelector('.track-actions').innerHTML = markup; }
  };
  repaintTrack = () => paint().catch(() => {});
  await paint().catch((e) => { card.querySelector('.track-status').textContent = e instanceof ApiError ? e.message : t('Xatolik yuz berdi'); });
  const timer = setInterval(() => {
    if (!card.isConnected) { clearInterval(timer); map.destroy(); return; }
    if (!document.hidden) paint().catch(() => {});        // tarmoq yo'q bo'lsa keyingi safar
  }, 5000);
}

function actionsHtml(b, tr, role, cat) {
  const notes = [];
  if (tr.location?.source === 'demo') notes.push(html`<span class="badge info track-flag">${t('Namoyish (simulyatsiya)')}</span>`);
  if (!tr.destination.exact) notes.push(html`<span class="badge warn track-flag">${t("Aniq nuqta belgilanmagan: tuman markazi ko'rsatilgan")}</span>`);
  if (role !== 'cleaner') return html`${notes}`;
  const sharing = share?.id === b.id;
  return html`${sharing ? html`<button type="button" class="btn danger sm" data-act="share-stop">${t("Ulashishni to'xtatish")}</button>`
      : tr.can_share ? html`<button type="button" class="btn sm" data-act="share-start" data-id="${b.id}">${icon('pin', 16)} ${t("Yo'lga chiqdim: joylashuvni ulashish")}</button>
        ${cat.demo_tools || state.user?.is_demo ? html`<button type="button" class="btn ghost sm" data-act="share-demo" data-id="${b.id}">▶ ${t('Demo yurish')}</button>` : ''}`
      : tr.enabled ? html`<span class="muted">${t('Joylashuvni ish boshlanishiga {n} soat qolganda ulashish mumkin', { n: tr.window_hours })}</span>` : ''}
    <a class="btn ghost sm" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination=${tr.destination.lat},${tr.destination.lng}">${t("Yo'l ko'rsatish")} ↗</a>${notes}`;
}

// ---------- tozalovchi: joylashuvni ulashish ----------
// Sahifalar o'rtasida o'tganda ham davom etadi; pastdagi yorliq buni doim ko'rsatib turadi.
let share = null;

function paintPill() {
  let pill = document.getElementById('share-pill');
  if (!share) { pill?.remove(); return; }
  if (!pill) { pill = document.createElement('div'); pill.id = 'share-pill'; pill.className = 'share-pill no-print'; pill.setAttribute('role', 'status'); document.body.append(pill); }
  pill.innerHTML = html`<i class="share-dot"></i><a href="#/cleaner/jobs/${share.id}">${share.demo ? t('Demo yurish') : t('Joylashuv ulashilmoqda')} · №${share.id}</a>
    <button type="button" data-act="share-stop">${t("To'xtatish")}</button>`.s;
}

export function stopShare(bookingId) {
  if (!share || (bookingId && share.id !== bookingId)) return;
  if (share.watch != null) navigator.geolocation.clearWatch(share.watch);
  clearInterval(share.timer);
  share = null;
  paintPill();
  repaintTrack();
}

async function send(session, point) {
  if (session !== share) return;
  session.sentAt = Date.now();
  try {
    await post(`/api/bookings/${session.id}/location`, point);
  } catch (e) {
    if (e instanceof ApiError && [401, 403, 404, 409, 422].includes(e.status) && session === share) { stopShare(); toast(e.message, 'bad'); }
  }
}

act['share-start'] = (el) => {
  if (!('geolocation' in navigator) || !window.isSecureContext) return toast(t("Joylashuv faqat HTTPS yoki localhost manzilida ishlaydi"), 'bad');
  stopShare();
  const session = share = { id: +el.dataset.id, last: null, sentAt: 0, watch: null };
  session.watch = navigator.geolocation.watchPosition(
    (pos) => {
      session.last = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) };
      if (Date.now() - session.sentAt >= 10000) send(session, session.last).then(repaintTrack);
    },
    (err) => { if (err.code === 1) { stopShare(); toast(t('Brauzer joylashuvga ruxsat bermadi. Sayt sozlamalaridan ruxsat bering'), 'bad'); } },
    { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
  session.timer = setInterval(() => { if (session.last && Date.now() - session.sentAt >= 40000) send(session, session.last); }, 10000);     // turib qolsa ham signal yangilanadi
  paintPill();
  repaintTrack();
};

act['share-demo'] = async (el) => {
  const id = +el.dataset.id;
  const { tracking: tr } = await get(`/api/bookings/${id}/tracking`);
  stopShare();
  const dest = [tr.destination.lat, tr.destination.lng];
  let at = tr.location && tr.distance_m > 400 ? [tr.location.lat, tr.location.lng] : [dest[0] + 0.02, dest[1] + 0.024];
  const step = [(dest[0] - at[0]) / 20, (dest[1] - at[1]) / 20];
  const session = share = { id, demo: true };
  let n = 0;
  const tick = () => {
    send(session, { lat: at[0], lng: at[1], demo: true }).then(repaintTrack);
    if (n++ >= 20) clearInterval(session.timer); else at = [at[0] + step[0], at[1] + step[1]];
  };
  tick();
  session.timer = setInterval(tick, 3000);
  paintPill();
};

act['share-stop'] = async () => {
  const id = share?.id || +document.getElementById('track-card')?.dataset.id;
  stopShare();
  if (id) { await del(`/api/bookings/${id}/location`); repaintTrack(); }
};

// ---------- manzil nuqtasini belgilash ----------
export const pinPicker = (a) => html`<div class="field pin-field"><span>${t('Xaritada joy (ixtiyoriy)')}</span>
  <div class="map-box pick"></div>
  <input type="hidden" name="lat" value="${a.lat ?? ''}"><input type="hidden" name="lng" value="${a.lng ?? ''}">
  <div class="row gap wrap"><button type="button" class="btn ghost sm" data-act="pin-me">${icon('pin', 16)} ${t('Men turgan joy')}</button><button type="button" class="btn ghost sm" data-act="pin-clear">${t("Nuqtani o'chirish")}</button></div>
  <small class="hint pin-note" aria-live="polite"></small></div>`;

let picker = null;

export function mountPicker(cat, form) {
  const box = form.querySelector('.map-box.pick');
  const area = () => cat.areas.find((x) => x.id === +form.elements.area_id.value) || cat.areas[0];
  const set = (lat, lng, focus) => {
    const has = lat !== null;
    form.elements.lat.value = has ? lat.toFixed(6) : '';
    form.elements.lng.value = has ? lng.toFixed(6) : '';
    map.setMarkers(has ? [{ id: 'pin', lat, lng, kind: 'home', text: '⌂', label: t('Belgilangan joy') }] : []);
    form.querySelector('.pin-note').textContent = has ? t('Nuqta belgilandi. Tozalovchi shu yerga keladi') : t('Uyingiz turgan joyni xaritada bosing');
    if (focus) map.setView(has ? [lat, lng] : [area().lat, area().lng], has ? 16 : 13);
  };
  const map = createMap(box, { tiles: cat.settings.map.tiles_enabled, labels: districts(cat), label: t('Manzil nuqtasini tanlash xaritasi'), onPick: (lat, lng) => set(lat, lng) });
  const lat = parseFloat(form.elements.lat.value), lng = parseFloat(form.elements.lng.value);
  set(Number.isFinite(lat) ? lat : null, Number.isFinite(lat) ? lng : null, true);
  form.elements.area_id.addEventListener('change', () => { if (!form.elements.lat.value) map.setView([area().lat, area().lng], 13); });
  picker = { set, form };
}

act['pin-clear'] = () => picker?.set(null, null, true);
act['pin-me'] = () => {
  if (!('geolocation' in navigator) || !window.isSecureContext) return toast(t("Joylashuv faqat HTTPS yoki localhost manzilida ishlaydi"), 'bad');
  navigator.geolocation.getCurrentPosition(
    (pos) => picker?.set(pos.coords.latitude, pos.coords.longitude, true),
    () => toast(t('Joylashuvni aniqlab bo\'lmadi. Nuqtani xaritada qo\'lda belgilang'), 'bad'), { enableHighAccuracy: true, timeout: 15000 });
};

// ---------- administrator xaritasi ----------
let filter = 'all';
const FILTERS = [['all', 'Hammasi'], ['pending', 'Tozalovchi kutayotgan'], ['accepted', 'Qabul qilingan'], ['in_progress', 'Jarayonda']];

async function adminMap() {
  return {
    title: t('Xarita'),
    html: html`${banner('admin', t('Jonli xarita'), t("Faol buyurtmalar, yo'ldagi tozalovchilar va tumanlar yuklamasi"))}
      <div class="chips-row" role="group" aria-label="${t('Holat bo\'yicha saralash')}">${FILTERS.map(([k, label]) => html`<button type="button" class="chip-btn" data-act="map-filter" data-k="${k}" aria-pressed="${filter === k ? 'true' : 'false'}">${t(label)} <b data-count-of="${k}"></b></button>`)}</div>
      <div class="map-page"><div class="card map-card"><div class="map-box big" id="admin-map"></div>
          <ul class="map-legend"><li><i class="k-pending"></i>${t('Tozalovchi kutayotgan')}</li><li><i class="k-accepted"></i>${t('Qabul qilingan')}</li><li><i class="k-in_progress"></i>${t('Jarayonda')}</li><li><i class="k-cleaner"></i>${t('Tozalovchi')}</li></ul></div>
        <div class="map-side"><div class="card"><h3>${t("Yo'ldagi va ishdagi tozalovchilar")}</h3><div id="map-cleaners" class="map-list"></div></div>
          <div class="card"><h3>${t('Faol buyurtmalar')}</h3><div id="map-jobs" class="map-list"></div></div></div></div>
      <div class="card"><h3>${t('Tumanlar bo\'yicha yuklama')}</h3><div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Tuman')}</th><th>${t('Faol buyurtmalar')}</th><th>${t('Kutayotgan')}</th><th>${t('Tozalovchilar')}</th></tr></thead><tbody id="map-areas"></tbody></table></div></div>`,
    mount: mountAdminMap,
  };
}

let repaintAdmin = () => {};

async function mountAdminMap() {
  const cat = await loadCatalog(), box = document.getElementById('admin-map');
  if (!box) return;
  const map = createMap(box, { tiles: cat.settings.map.tiles_enabled, labels: districts(cat), label: t('Buyurtmalar va tozalovchilar xaritasi'), zoom: 11 });
  let data = null, fitted = false;
  const draw = () => {
    const jobs = data.bookings.filter((j) => filter === 'all' || j.status === filter);
    const marks = jobs.map((j) => ({ id: `b${j.id}`, lat: j.lat, lng: j.lng, kind: `job ${j.status}`, text: String(j.id), label: `№${j.id} · ${loc(j, 'service')} · ${j.customer}`, onClick: () => openByName('booking', j.id) }));
    for (const c of data.cleaners) marks.push({ id: `c${c.id}-${c.booking_id}`, lat: c.lat, lng: c.lng, kind: `cleaner${c.stale ? ' stale' : ''}`, text: '🧹', label: `${c.name} · №${c.booking_id}`, onClick: () => openByName('user', c.id) });
    map.setMarkers(marks);
    if (!fitted && marks.length) { fitted = true; map.fit(marks.map((m) => [m.lat, m.lng]), 14); }
    for (const [k] of FILTERS) { const n = document.querySelector(`[data-count-of="${k}"]`); if (n) n.textContent = k === 'all' ? data.bookings.length : data.bookings.filter((j) => j.status === k).length; }
    document.getElementById('map-cleaners').innerHTML = data.cleaners.length ? html`${data.cleaners.map((c) => html`<button type="button" class="map-item" data-drawer="user" data-arg="${c.id}"><b>${c.name}</b>
        <small>№${c.booking_id} · ${c.status === 'on_site' ? t('Ish joyida') : c.stale ? t("Signal yo'q") : t("Yo'lda, ~{n} daqiqa", { n: c.eta_min })}${c.source === 'demo' ? ` · ${t('demo')}` : ''}</small></button>`)}`.s
      : html`<p class="muted">${t("Hozir hech kim joylashuv ulashmayapti")}</p>`.s;
    document.getElementById('map-jobs').innerHTML = jobs.length ? html`${jobs.slice(0, 40).map((j) => html`<button type="button" class="map-item" data-drawer="booking" data-arg="${j.id}"><span class="map-item-head"><b>№${j.id} · ${loc(j, 'service')}</b>${statusBadge(j.status)}</span>
        <small>${fmtDate(j.scheduled_at)} · ${j.customer}${j.cleaner ? ` · 🧹 ${j.cleaner}` : ''}</small></button>`)}`.s : html`<p class="muted">${t("Buyurtma yo'q")}</p>`.s;
    document.getElementById('map-areas').innerHTML = html`${[...data.areas].sort((a, b) => b.active - a.active).map((a) => html`<tr><td>${loc(a)}</td><td>${a.active}</td><td>${a.waiting ? html`<span class="badge warn">${a.waiting}</span>` : 0}</td>
        <td>${a.active && !a.cleaners ? html`<span class="badge bad">${t("yo'q")}</span>` : a.cleaners}</td></tr>`)}`.s;
  };
  const load = async () => { data = await get('/api/admin/map'); if (box.isConnected) draw(); };
  repaintAdmin = () => { if (data && box.isConnected) draw(); };
  await load();
  const timer = setInterval(() => {
    if (!box.isConnected) { clearInterval(timer); map.destroy(); return; }
    if (!document.hidden) load().catch(() => {});
  }, 10000);
}

act['map-filter'] = (el) => {
  filter = el.dataset.k;
  document.querySelectorAll('.chip-btn[data-k]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === filter ? 'true' : 'false'));
  repaintAdmin();
};

export const trackRoutes = [{ path: '/admin/map', roles: ['admin'], render: adminMap }];
