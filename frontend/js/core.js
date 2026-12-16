// Umumiy yadro: API, til, xavfsiz HTML shablon, modal, toast, formatlash.
import { RU } from './i18n-ru.js';

// ---------- Til ----------
function initialLang() {
  const c = (document.cookie.match(/(?:^|;\s*)lang=(uz|ru)/) || [])[1];
  if (c) return c;
  try { const s = localStorage.getItem('lang'); if (s === 'uz' || s === 'ru') return s; } catch { /* private mode */ }
  return (navigator.language || '').slice(0, 2) === 'ru' ? 'ru' : 'uz';
}
export let lang = initialLang();
export function setLang(l) {
  lang = l;
  document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`;
  try { localStorage.setItem('lang', l); } catch { /* private mode */ }
  document.documentElement.lang = l;
}
setLang(lang);

/** t("O'zbekcha matn {n}", {n: 3}) — ruscha tarjima RU lug'atidan olinadi. */
export function t(text, params) {
  let s = lang === 'ru' ? (RU[text] ?? text) : text;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] ?? m));
  return s;
}
/** Server yoki katalog ob'ektidagi name_uz / name_ru maydonidan tanlash. */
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
  let res;
  try {
    res = await fetch(path, {
      method, credentials: 'same-origin',
      headers: { 'X-Requested-With': 'fetch', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(t('Internetga ulanib bo\'lmadi. Ulanishni tekshiring'), 0);
  }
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
  return state.user;
}

// ---------- Formatlash ----------
export const money = (n) => `${Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${t("so'm")}`;
const WD = { uz: ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'], ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] };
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
  out: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9', back: 'M19 12H5M12 19l-7-7 7-7',
};
export const icon = (name, size = 20) => raw(`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[name] || ''}"/></svg>`);
export const SERVICE_EMOJI = { sparkle: '✨', shine: '🧼', brush: '🧱', box: '📦', office: '🏢' };
export const svcIcon = (s) => SERVICE_EMOJI[s?.icon] || '🧹';

export const todayStr = () => { const d = new Date(Date.now() + 5 * 3600000); return d.toISOString().slice(0, 10); };
export const addDays = (days) => new Date(Date.now() + 5 * 3600000 + days * 86400000).toISOString().slice(0, 10);
