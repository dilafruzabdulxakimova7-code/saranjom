// Umumiy yadro: API, til, xavfsiz HTML shablon, modal, toast, formatlash.
// ---------- Til ----------
export const LANGS = { uz: "O'zbekcha", ru: 'Русский', en: 'English' };
// Lug'atlar (~25 KB gzip) faqat kerak bo'lgan til uchun yuklanadi: o'zbekcha matn kalit sifatida kodning o'zida bor
const DICT = {};
const DICT_FILE = { ru: () => import('./i18n-ru.js').then((m) => m.RU), en: () => import('./i18n-en.js').then((m) => m.EN) };
async function loadDict(l) {
  if (!DICT_FILE[l] || DICT[l]) return;
  try { DICT[l] = await DICT_FILE[l](); } catch { /* tarmoq yo'q: o'zbekcha matn ko'rinadi, keyingi safar qayta uriniladi */ }
}
function initialLang() {
  const c = (document.cookie.match(/(?:^|;\s*)lang=(uz|ru|en)/) || [])[1];
  if (c) return c;
  try { const s = localStorage.getItem('lang'); if (Object.hasOwn(LANGS, s)) return s; } catch { /* private mode */ }
  return (navigator.language || '').slice(0, 2) === 'ru' ? 'ru' : 'uz';
}
const hadCookie = /(?:^|;\s*)lang=(uz|ru|en)/.test(document.cookie);
let hadStored = false;
try { hadStored = Object.hasOwn(LANGS, localStorage.getItem('lang')); } catch { /* private rejim */ }
/** Foydalanuvchi tilni hali tanlamagan (birinchi tashrif) bo'lsa — administrator belgilagan boshlang'ich til qo'llanadi. */
export const langWasChosen = hadCookie || hadStored;
export let lang = initialLang();
export async function setLang(l) {
  await loadDict(l);
  lang = l;
  document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`;
  try { localStorage.setItem('lang', l); } catch { /* private mode */ }
  document.documentElement.lang = l;
}
await setLang(lang);

/** t("O'zbekcha matn {n}", {n: 3}) — tarjima tanlangan til lug'atidan olinadi. */
export function t(text, params) {
  let s = DICT[lang]?.[text] ?? text;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] ?? m));
  return s;
}
/** Server yoki katalog ob'ektidagi name_uz / name_ru / name_en maydonidan tanlash. */
/** Administrator sozlamalaridagi shior (tilga mos), bo'lmasa tayyor matn. */
export const tagline = (cat) => cat?.settings?.general?.[`tagline_${lang}`] || t("Uyingiz ozoda. Vaqtingiz o'zingizniki.");
export const loc = (o, base = 'name') => (o && (o[`${base}_${lang}`] || o[`${base}_uz`])) || '';

// ---------- Xavfsiz HTML ----------
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s));
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const part = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join('') : v === false || v == null ? '' : esc(v));
/** html`...` — barcha qiymatlar avtomatik ekranlanadi (XSS), ichma-ich html`` va raw() ekranlanmaydi. */
export function html(strings, ...vals) {
  let out = strings[0];
  vals.forEach((v, i) => { out += part(v) + strings[i + 1]; });
  return new Raw(out);
}

// ---------- API ----------
export class ApiError extends Error {
  constructor(message, status, errors) { super(message); this.status = status; this.errors = errors || []; }
}
export async function api(path, { method = 'GET', body } = {}) {
  const file = body instanceof Blob;      // fayl o'zi yuboriladi, qolgani JSON
  let res;
  try {
    const early = method === 'GET' && window.sjEarly?.[path];          // early.js allaqachon yuborgan so'rov (faqat birinchi marta)
    if (early) { delete window.sjEarly[path]; res = await early.catch(() => null); }
    res ||= await fetch(path, {
      method, credentials: 'same-origin',
      headers: { 'X-Requested-With': 'fetch', ...(body !== undefined ? { 'Content-Type': file ? body.type || 'application/octet-stream' : 'application/json' } : {}) },
      body: body === undefined ? undefined : file ? body : JSON.stringify(body),
    });
  } catch {
    window.dispatchEvent(new Event('sj-net-down'));        // brauzer "online" desa ham server bilan aloqa yo'q (pwa.js ogohlantiradi)
    throw new ApiError(t('Internetga ulanib bo\'lmadi. Ulanishni tekshiring'), 0);
  }
  window.dispatchEvent(new Event('sj-net-up'));
  let data = {};
  try { data = await res.json(); } catch { /* bo'sh javob */ }
  if (!res.ok) throw new ApiError(data.detail || t('Xatolik yuz berdi'), res.status, data.errors);
  return data;
}
export const get = (p) => api(p);
export const post = (p, body = {}) => api(p, { method: 'POST', body });
export const put = (p, body) => api(p, { method: 'PUT', body });
export const patch = (p, body) => api(p, { method: 'PATCH', body });
export const del = (p) => api(p, { method: 'DELETE' });

/** Telefondagi katta rasmni yuklashdan oldin kichraytiradi (uzun tomoni 2000px, JPEG). PDF o'zgarmaydi. */
export async function shrinkImage(file, max = 2000) {
  if (!file.type.startsWith('image/') || file.size < 1500000) return file;
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * k);
    canvas.height = Math.round(img.height * k);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', 0.85));
  } catch { return file; }      // brauzer o'qiy olmasa asl fayl yuboriladi, server tekshiradi
}

// ---------- Yo'naltirish ----------
export const go = (path) => { location.hash = '#' + path; };
export const HOME = { customer: '/customer', cleaner: '/cleaner', admin: '/admin' };

// ---------- Holat ----------
export const state = { user: null, catalog: null, unread: 0 };
export async function loadCatalog(force = false) {
  if (!state.catalog || force) state.catalog = await get('/api/catalog');
  return state.catalog;
}
export async function loadMe() {
  const r = await get('/api/auth/me');
  state.user = r.user;
  state.unread = r.user ? r.user.unread : 0;
  if (state.catalog && !!state.catalog.sandbox !== !!r.user?.is_demo) state.catalog = null;          // demo bazadan kelgan katalog kirgandan/chiqqandan keyin qayta yuklanadi
  try { if (r.user) localStorage.setItem('sjRole', r.user.role); else localStorage.removeItem('sjRole'); } catch { /* private rejim */ }          // early.js: keyingi ochilishda bo'lim oldindan yuklanadi
  return state.user;
}

// ---------- Formatlash ----------
export const money = (n) => `${Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${t("so'm")}`;
export const WD = { uz: ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'], ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
export function fmtDate(s) {
  if (!s) return '';
  const [d, tm] = s.split(' ');
  const [y, m, dd] = d.split('-');
  const wd = WD[lang][new Date(Date.UTC(+y, +m - 1, +dd)).getUTCDay()];
  return `${wd}, ${dd}.${m}.${y}${tm ? ', ' + tm.slice(0, 5) : ''}`;
}
/** Serverdagi UTC vaqtni (YYYY-MM-DD HH:MM:SS) Toshkent vaqtida ko'rsatadi. */
export function fmtStamp(s) {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T') + 'Z');
  const p = new Date(d.getTime() + 5 * 3600000);
  const z = (n) => String(n).padStart(2, '0');
  return `${z(p.getUTCDate())}.${z(p.getUTCMonth() + 1)}.${p.getUTCFullYear()}, ${z(p.getUTCHours())}:${z(p.getUTCMinutes())}`;
}
export const fmtMin = (m) => { const h = Math.floor(m / 60), r = m % 60; return `${h ? h + ' ' + t('soat') : ''}${h && r ? ' ' : ''}${r ? r + ' ' + t('daq') : ''}`.trim(); };
export const fmtNum = (n) => Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const stars = (n) => '★'.repeat(Math.round(n || 0)) + '☆'.repeat(5 - Math.round(n || 0));

export const STATUS = {
  pending: ['Tozalovchi kutilmoqda', 'warn'], accepted: ['Qabul qilindi', 'info'], in_progress: ['Bajarilmoqda', 'accent'],
  completed: ['Yakunlandi', 'ok'], cancelled: ['Bekor qilindi', 'bad'],
};
export const statusBadge = (s) => html`<span class="badge ${STATUS[s]?.[1] || ''}">${t(STATUS[s]?.[0] || s)}</span>`;
export const PAY = { cash: 'Naqd', test_card: 'Sinov karta' };
export const PAYSTATE = { unpaid: "To'lanmagan", paid: "To'langan", refunded: 'Qaytarilgan' };

// ---------- Toast va modal ----------
export function toast(msg, kind = 'ok') {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3600);
  setTimeout(() => el.remove(), 4000);
}
export function modal(content, { wide = false } = {}) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.id = 'modal';
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><button class="modal-x" data-act="modal-close" aria-label="${esc(t('Yopish'))}">×</button>${content.s}</div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('no-scroll');
  const f = wrap.querySelector('input,select,textarea,button:not(.modal-x)');
  if (f) f.focus();
  return wrap;
}
export function closeModal() {
  document.getElementById('modal')?.remove();
  document.body.classList.remove('no-scroll');
}
export function confirmBox(message, okText = 'Ha') {
  return new Promise((resolve) => {
    const m = modal(html`<h3>${message}</h3><div class="row end gap"><button class="btn ghost" data-c="0">${t('Yo\'q')}</button><button class="btn danger" data-c="1">${t(okText)}</button></div>`);
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]');
      if (b) { closeModal(); resolve(b.dataset.c === '1'); }
      else if (e.target.closest('[data-act="modal-close"]') || e.target === m) resolve(false);
    });
  });
}

// ---------- Forma yordamchilari ----------
export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
    else out[el.name] = el.value;
  }
  return out;
}
export function showErrors(form, err) {
  form.querySelectorAll('.field-err').forEach((e) => e.remove());
  const box = form.querySelector('.form-err');
  if (box) { box.textContent = err.message; box.hidden = false; }
  (err.errors || []).forEach((e) => {
    const input = form.querySelector(`[name="${e.field}"]`);
    if (input) { input.classList.add('invalid'); const s = document.createElement('small'); s.className = 'field-err'; s.textContent = e.msg; input.closest('label,.field')?.appendChild(s); }
  });
}
export async function submitForm(form, fn) {
  const btn = form.querySelector('[type="submit"]');
  form.querySelectorAll('.invalid').forEach((i) => i.classList.remove('invalid'));
  form.querySelectorAll('.field-err').forEach((e) => e.remove());
  const box = form.querySelector('.form-err'); if (box) box.hidden = true;
  if (btn) btn.disabled = true;
  try { await fn(); } catch (e) { if (e instanceof ApiError) showErrors(form, e); else throw e; } finally { if (btn) btn.disabled = false; }
}
export const debounce = (fn, ms = 300) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; };

// ---------- Ikonkalar ----------
const I = {
  home: 'M3 11l9-8 9 8v10a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1z', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  chat: 'M21 12a8 8 0 01-11.5 7.2L3 21l1.8-6.3A8 8 0 1121 12z', bell: 'M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0',
  user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z', plus: 'M12 5v14M5 12h14',
  map: 'M12 21s7-6.2 7-11.5a7 7 0 10-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z', chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  users: 'M17 21v-2a4 4 0 00-3-3.9M9 11a4 4 0 100-8 4 4 0 000 8zM3 21v-2a4 4 0 014-4h4a4 4 0 014 4v2M16 3.1a4 4 0 010 7.8',
  check: 'M20 6L9 17l-5-5', tag: 'M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8zM7.5 7.5h.01', flag: 'M4 22V4M4 4h13l-2 4 2 4H4',
  star: 'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z', cash: 'M3 7h18v10H3zM12 14a2 2 0 100-4 2 2 0 000 4z', log: 'M9 12h6M9 16h6M7 3h8l4 4v14H7zM15 3v4h4',
  mail: 'M3 5h18v14H3zM3 7l9 6 9-6', cog: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z', 'eye-off': 'M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.500 0 10 7 10 7a17 17 0 01-3.300 4.200M6.600 6.600C3.700 8.500 2 12 2 12s3.500 7 10 7a10 10 0 004.200-.900M9.900 9.900a3 3 0 004.200 4.200',
  key: 'M15 7a4 4 0 11-3.9 4.9L9 14H7v2H5v3H2v-3.5l7.6-7.6A4 4 0 0115 7zM16 8h.01',
  menu: 'M4 6h16M4 12h16M4 18h16', moon: 'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  info: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 11v6M12 7h.01',
  pin: 'M12 21s7-6.2 7-11.5a7 7 0 10-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  out: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9', back: 'M19 12H5M12 19l-7-7 7-7',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4', camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 100-8 4 4 0 000 8z',
  clock: 'M12 8v4l3 2M12 21a9 9 0 100-18 9 9 0 000 18z', globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
  phone: 'M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.100 19.500 19.500 0 01-6-6A19.800 19.800 0 012.100 4.200 2 2 0 014.100 2h3a2 2 0 012 1.700c.1 1 .4 1.900.7 2.800a2 2 0 01-.5 2.100L8.100 9.900a16 16 0 006 6l1.300-1.300a2 2 0 012.100-.4c.9.3 1.800.6 2.800.7a2 2 0 011.700 2z',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16', bath: 'M4 12h16v3a4 4 0 01-4 4H8a4 4 0 01-4-4zM6 12V6a2 2 0 014 0M8 19l-1 2M16 19l1 2', bolt: 'M13 2L3 14h9l-1 8 10-12h-9z', award: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3',
  calendar: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18', search: 'M21 21l-4.3-4.3M11 18a7 7 0 100-14 7 7 0 000 14z', print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z',
  repeat: 'M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 01-4 4H3', trend: 'M3 17l6-6 4 4 8-8M14 7h7v7', lock: 'M5 11h14v10H5zM8 11V7a4 4 0 118 0v4',
  x: 'M18 6L6 18M6 6l12 12', heart: 'M20.8 4.6a5.500 5.500 0 00-7.800 0L12 5.700l-1-1.100a5.500 5.500 0 00-7.800 7.800l1 1.100L12 21l7.800-7.500 1-1.100a5.500 5.500 0 000-7.800z',
  image: 'M3 4h18v16H3zM8.500 10a1.500 1.500 0 100-3 1.500 1.500 0 000 3zM21 15l-5-5L5 20', route: 'M6 19a3 3 0 100-6 3 3 0 000 6zM18 11a3 3 0 100-6 3 3 0 000 6zM9 16h6a3 3 0 003-3V11',
};
export const icon = (name, size = 20) => raw(`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[name] || ''}"/></svg>`);
export const SERVICE_EMOJI = { sparkle: '✨', shine: '🧼', brush: '🧱', box: '📦', office: '🏢' };
export const svcIcon = (s) => SERVICE_EMOJI[s?.icon] || '🧹';

export const todayStr = () => { const d = new Date(Date.now() + 5 * 3600000); return d.toISOString().slice(0, 10); };
export const addDays = (days) => new Date(Date.now() + 5 * 3600000 + days * 86400000).toISOString().slice(0, 10);
