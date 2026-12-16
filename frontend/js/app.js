// Ilova qobig'i: marshrutlash, navigatsiya, til, bildirishnomalar.
import { act, forms, inputs, setRerender } from './bus.js';
import { ApiError, HOME, closeModal, get, go, html, icon, lang, loadCatalog, loadMe, post, setLang, state, submitForm, t, toast, patch } from './core.js';
import { publicRoutes } from './views-public.js';
import { customerRoutes } from './views-customer.js';
import { cleanerRoutes } from './views-cleaner.js';
import { adminRoutes } from './views-admin.js';
import { sharedRoutes } from './views-shared.js';

const ROUTES = [...publicRoutes, ...customerRoutes, ...cleanerRoutes, ...adminRoutes, ...sharedRoutes];
const main = document.getElementById('main');

function compile(pattern) {
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  return { rx, keys };
}
ROUTES.forEach((r) => Object.assign(r, compile(r.path)));

const currentPath = () => (location.hash.slice(1).split('?')[0].split('#')[0] || '/');
const currentQuery = () => new URLSearchParams(location.hash.split('?')[1] || '');

const NAV = {
  customer: [['/customer', 'home', 'Bosh sahifa'], ['/order', 'plus', 'Buyurtma'], ['/customer/bookings', 'list', 'Buyurtmalarim'], ['/chat', 'chat', 'Xabarlar'], ['/account', 'user', 'Profil']],
  cleaner: [['/cleaner', 'home', 'Bosh sahifa'], ['/cleaner/offers', 'tag', 'Takliflar'], ['/cleaner/jobs', 'list', 'Ishlarim'], ['/chat', 'chat', 'Xabarlar'], ['/cleaner/profile', 'user', 'Profil']],
  admin: [['/admin', 'chart', 'Panel'], ['/admin/bookings', 'list', 'Buyurtmalar'], ['/admin/cleaners', 'users', 'Tozalovchilar'], ['/admin/users', 'user', 'Foydalanuvchilar'], ['/admin/catalog', 'tag', 'Katalog'],
    ['/admin/complaints', 'flag', 'Shikoyatlar'], ['/admin/reviews', 'star', 'Sharhlar'], ['/admin/payments', 'cash', 'To\'lovlar'], ['/admin/messages', 'mail', 'Xabarlar'], ['/admin/audit', 'log', 'Jurnal'], ['/chat', 'chat', 'Chatlar']],
};
const MORE = { customer: [['/notifications', 'bell', 'Bildirishnomalar'], ['/account', 'cog', 'Sozlamalar']], cleaner: [['/cleaner/reviews', 'star', 'Sharhlar'], ['/notifications', 'bell', 'Bildirishnomalar'], ['/account', 'cog', 'Sozlamalar']], admin: [['/notifications', 'bell', 'Bildirishnomalar'], ['/account', 'cog', 'Sozlamalar']] };

const ROOTS = ['/customer', '/cleaner', '/admin'];
function active(path, item) { return path === item || (!ROOTS.includes(item) && path.startsWith(item + '/')); }

function chrome(path) {
  const u = state.user;
  const nav = u ? NAV[u.role] : [];
  const items = nav.map(([p, ic, label]) => html`<a href="#${p}" class="${active(path, p) ? 'on' : ''}">${icon(ic)}<span>${t(label)}</span></a>`);
  document.getElementById('header').innerHTML = html`
    <a href="#/" class="logo"><span class="logo-mark">S</span><span>SARANJOM</span></a>
    <nav class="top-links">${u ? '' : html`<a href="#/services">${t('Xizmatlar')}</a><a href="#/#how">${t('Qanday ishlaydi')}</a><a href="#/#contact">${t('Aloqa')}</a>`}</nav>
    <div class="head-right">
      <button class="lang" data-act="lang" aria-label="Til">${lang === 'uz' ? 'RU' : 'UZ'}</button>
      ${u ? html`<a href="#/notifications" class="bell" aria-label="${t('Bildirishnomalar')}">${icon('bell')}${state.unread ? html`<b>${state.unread > 9 ? '9+' : state.unread}</b>` : ''}</a>
        <a href="#/account" class="avatar" title="${u.full_name}">${u.full_name.trim()[0].toUpperCase()}</a>`
        : html`<a href="#/login" class="btn ghost sm">${t('Kirish')}</a><a href="#/register" class="btn sm hide-s">${t("Ro'yxatdan o'tish")}</a>`}
    </div>`.s;
  const side = document.getElementById('side');
  if (u) {
    side.hidden = false;
    side.innerHTML = html`<div class="side-user"><b>${u.full_name}</b><small>${t({ customer: 'Mijoz', cleaner: 'Tozalovchi', admin: 'Administrator' }[u.role])}</small></div>
      ${items}<hr>${MORE[u.role].map(([p, ic, l]) => html`<a href="#${p}" class="${path === p ? 'on' : ''}">${icon(ic)}<span>${t(l)}</span></a>`)}
      <a href="#/" data-act="logout" class="out">${icon('out')}<span>${t('Chiqish')}</span></a>`.s;
  } else side.hidden = true;
  const tabs = document.getElementById('tabs');
  if (u) {
    const mobile = u.role === 'admin' ? NAV.admin.slice(0, 4).concat([['/notifications', 'bell', 'Boshqa']]) : nav;
    tabs.hidden = false;
    tabs.innerHTML = mobile.map(([p, ic, label]) => html`<a href="#${p}" class="${active(path, p) ? 'on' : ''}">${icon(ic)}<span>${t(label)}</span></a>`).join('');
  } else tabs.hidden = true;
  document.body.classList.toggle('has-side', !!u);
}

let renderToken = 0;
async function render() {
  const token = ++renderToken;
  closeModal();
  const path = currentPath();
  let match = null, params = {};
  for (const r of ROUTES) {
    const m = r.rx.exec(path);
    if (m) { match = r; r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); }); break; }
  }
  if (!match) return go('/');
  const u = state.user;
  if (match.roles && !u) { sessionStorage.setItem('next', location.hash); return go('/login'); }
  if (match.roles && !match.roles.includes(u.role)) return go(HOME[u.role] || '/');
  if (match.guest && u) return go(HOME[u.role]);
  chrome(path);
  main.classList.add('loading');
  try {
    const v = await match.render({ params, query: currentQuery(), path });
    if (token !== renderToken) return;
    main.innerHTML = (v.html || v).s;
    window.scrollTo(0, 0);
    if (v.mount) v.mount(main);
    document.title = (v.title ? v.title + ' · ' : '') + 'SARANJOM';
  } catch (e) {
    if (token !== renderToken) return;
    if (e instanceof ApiError && e.status === 401) { state.user = null; sessionStorage.setItem('next', location.hash); return go('/login'); }
    main.innerHTML = html`<div class="empty"><h2>${e instanceof ApiError ? e.message : t('Xatolik yuz berdi')}</h2><button class="btn" data-act="reload">${t('Qayta urinish')}</button></div>`.s;
    if (!(e instanceof ApiError)) console.error(e);
  } finally {
    if (token === renderToken) main.classList.remove('loading');
  }
  // "#/#how" kabi bo'lim havolalari
  const anchor = location.hash.split('#')[2];
  if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth' });
}
setRerender(render);

// ---------- Umumiy hodisalar ----------
act.lang = async () => {
  const next = lang === 'uz' ? 'ru' : 'uz';
  setLang(next);
  if (state.user) { try { await patch('/api/account/profile', { lang: next }); } catch { /* tilni saqlab bo'lmadi: sahifa baribir almashadi */ } }
  await render();
};
act.reload = () => render();
act['modal-close'] = () => closeModal();
act.logout = async (el, ev) => {
  ev.preventDefault();
  try { await post('/api/auth/logout'); } catch { /* chiqish baribir davom etadi */ }
  state.user = null; state.unread = 0;
  go('/');
  await render();
};

document.addEventListener('click', async (e) => {
  const modalWrap = e.target.closest('.modal-wrap');
  if (modalWrap && e.target === modalWrap) return closeModal();
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = act[el.dataset.act];
  if (!fn) return;
  if (el.tagName === 'BUTTON' && el.dataset.once) el.disabled = true;
  try { await fn(el, e); } catch (err) {
    if (err instanceof ApiError) toast(err.message, 'bad'); else { console.error(err); toast(t('Xatolik yuz berdi'), 'bad'); }
  } finally { if (el.dataset.once) el.disabled = false; }
});
document.addEventListener('submit', async (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const fn = forms[form.dataset.form];
  if (!fn) return;
  await submitForm(form, async () => { await fn(form, e); });
});
document.addEventListener('input', (e) => { const el = e.target.closest('[data-input]'); if (el && inputs[el.dataset.input]) inputs[el.dataset.input](el, e); });
document.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (el && inputs[el.dataset.change]) inputs[el.dataset.change](el, e); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
window.addEventListener('hashchange', render);

// ---------- Bildirishnomalar: har 30 soniyada yangilanish soni ----------
setInterval(async () => {
  if (!state.user || document.hidden) return;
  try {
    const r = await get('/api/auth/me');
    if (!r.user) { state.user = null; return render(); }
    if (r.user.unread !== state.unread) { state.unread = r.user.unread; chrome(currentPath()); window.dispatchEvent(new Event('sj-unread')); }
  } catch { /* tarmoq yo'q: keyingi safar */ }
}, 30000);

// ---------- Ishga tushirish ----------
(async () => {
  document.documentElement.lang = lang;
  try { await Promise.all([loadMe(), loadCatalog()]); } catch (e) { console.error(e); }
  if (state.user && location.hash === '' ) go(HOME[state.user.role]);
  await render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();

