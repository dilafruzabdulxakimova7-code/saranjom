// Ilova qobig'i: marshrutlash, navigatsiya, til, bildirishnomalar.
import { act, forms, inputs, setRerender } from './bus.js';
import { ApiError, HOME, LANGS, closeModal, get, go, html, icon, lang, loadCatalog, loadMe, modal, post, raw, setLang, state, submitForm, t, toast, patch } from './core.js';
import { publicRoutes } from './views-public.js';
import { customerRoutes } from './views-customer.js';
import { cleanerRoutes } from './views-cleaner.js';
import { adminRoutes } from './views-admin.js';
import { analyticsRoutes } from './views-analytics.js';
import { scheduleRoutes } from './views-schedule.js';
import { sharedRoutes } from './views-shared.js';
import { effects } from './ui.js';
import { openPalette, paletteOpen } from './palette.js';
import { canInstall, initPwa, offlineScreen, onInstallChange } from './pwa.js';

const ROUTES = [...publicRoutes, ...customerRoutes, ...cleanerRoutes, ...adminRoutes, ...analyticsRoutes, ...scheduleRoutes, ...sharedRoutes];
const main = document.getElementById('main');

function compile(pattern) {
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  return { rx, keys };
}
ROUTES.forEach((r) => Object.assign(r, compile(r.path)));

const currentPath = () => (location.hash.slice(1).split('?')[0].split('#')[0] || '/');
const currentQuery = () => new URLSearchParams(location.hash.split('?')[1] || '');

// [yo'l, belgi, nom, telefondagi qisqa nom]
const NAV = {
  customer: [['/customer', 'home', 'Bosh sahifa', 'Asosiy'], ['/order', 'plus', 'Buyurtma'], ['/customer/bookings', 'list', 'Buyurtmalarim', 'Tarix'], ['/chat', 'chat', 'Xabarlar'], ['/account', 'user', 'Profil'],
    ['/customer/addresses', 'pin', 'Manzillarim']],
  cleaner: [['/cleaner', 'home', 'Bosh sahifa', 'Asosiy'], ['/cleaner/offers', 'tag', 'Takliflar'], ['/cleaner/jobs', 'list', 'Ishlarim'], ['/cleaner/schedule', 'calendar', 'Jadval'], ['/cleaner/earnings', 'cash', 'Daromad'], ['/chat', 'chat', 'Xabarlar'], ['/cleaner/profile', 'user', 'Profil']],
  admin: [['/admin', 'chart', 'Panel'], ['/admin/analytics', 'trend', 'Tahlil'], ['/admin/bookings', 'list', 'Buyurtmalar'], ['/admin/cleaners', 'users', 'Tozalovchilar', 'Arizalar'], ['/admin/users', 'user', 'Foydalanuvchilar', 'Hisoblar'], ['/admin/catalog', 'tag', 'Katalog'],
    ['/admin/complaints', 'flag', 'Shikoyatlar'], ['/admin/reviews', 'star', 'Sharhlar'], ['/admin/payments', 'cash', "To'lovlar"], ['/admin/messages', 'mail', 'Xabarlar'], ['/admin/audit', 'log', 'Jurnal'], ['/chat', 'chat', 'Chatlar'], ['/admin/settings', 'cog', 'Komissiya va qoidalar']],
};
const MORE = { customer: [['/notifications', 'bell', 'Bildirishnomalar']], cleaner: [['/cleaner/reviews', 'star', 'Sharhlar'], ['/notifications', 'bell', 'Bildirishnomalar'], ['/account', 'cog', 'Sozlamalar']], admin: [['/notifications', 'bell', 'Bildirishnomalar'], ['/account', 'cog', 'Sozlamalar']] };
// Telefonning pastki menyusiga sig'adigan bo'limlar; qolganlari "Yana" varag'ida
const TABS = { customer: 4, cleaner: 4, admin: 4 };

const ROOTS = ['/customer', '/cleaner', '/admin'];
function active(path, item) { return path === item || (!ROOTS.includes(item) && path.startsWith(item + '/')); }
const link = (path, [p, ic, label, short], useShort) => html`<a href="#${p}" class="${active(path, p) ? 'on' : ''}" ${active(path, p) ? raw('aria-current="page"') : ''}>${icon(ic)}<span>${t((useShort && short) || label)}</span></a>`;
const themeButton = () => {
  const dark = window.sjTheme.resolved() === 'dark';
  return html`<button class="icon-btn" data-act="theme" aria-label="${dark ? t('Yorug\' rejim') : t('Qorong\'i rejim')}">${icon(dark ? 'sun' : 'moon')}</button>`;
};

function chrome(path) {
  const u = state.user;
  document.getElementById('header').innerHTML = html`
    <a href="#/" class="logo"><span class="logo-mark">S</span><span>SARANJOM</span></a>
    <nav class="top-links">${u ? '' : html`<a href="#/services">${t('Xizmatlar')}</a><a href="#/#how">${t('Qanday ishlaydi')}</a><a href="#/#contact">${t('Aloqa')}</a>`}</nav>
    <div class="head-right">
      <button class="icon-btn hide-s" data-act="palette" aria-label="${t('Qidirish va buyruqlar')}" title="Ctrl+K">${icon('search')}</button>
      <span class="${u ? '' : 'hide-xs'}">${themeButton()}</span>
      <select class="lang" data-change="ui-lang" aria-label="${t('Til')}">${Object.keys(LANGS).map((l) => html`<option value="${l}" ${l === lang ? 'selected' : ''}>${l.toUpperCase()}</option>`)}</select>
      ${u ? html`<a href="#/notifications" class="bell" aria-label="${t('Bildirishnomalar')}">${icon('bell')}${state.unread ? html`<b>${state.unread > 9 ? '9+' : state.unread}</b>` : ''}</a>
        <a href="#/account" class="avatar hide-s" title="${u.full_name}">${u.full_name.trim()[0].toUpperCase()}</a>`
        : html`<a href="#/login" class="btn ghost sm">${t('Kirish')}</a><a href="#/register" class="btn sm hide-s">${t("Ro'yxatdan o'tish")}</a>
          <button class="icon-btn hide-l" data-act="menu" aria-label="${t('Menyu')}">${icon('menu')}</button>`}
    </div>`.s;
  document.querySelector('.skip').textContent = t("Asosiy qismga o'tish");
  const side = document.getElementById('side');
  if (u) {
    side.hidden = false;
    side.innerHTML = html`<div class="side-user"><b>${u.full_name}</b><small>${t({ customer: 'Mijoz', cleaner: 'Tozalovchi', admin: 'Administrator' }[u.role])}</small></div>
      ${NAV[u.role].map((n) => link(path, n))}<hr>${MORE[u.role].map((n) => link(path, n))}
      <a href="#/" data-act="logout" class="out">${icon('out')}<span>${t('Chiqish')}</span></a>`.s;
  } else side.hidden = true;
  const tabs = document.getElementById('tabs');
  if (u) {
    const main4 = NAV[u.role].slice(0, TABS[u.role]);
    const inMore = !main4.some(([p]) => active(path, p));
    tabs.hidden = false;
    tabs.innerHTML = html`${main4.map((n) => link(path, n, true))}<button class="${inMore ? 'on' : ''}" data-act="menu">${icon('menu')}<span>${t('Yana')}</span></button>`.s;
  } else tabs.hidden = true;
  document.body.classList.toggle('has-side', !!u);
}

/** Telefondagi "Yana" (yoki mehmon menyusi): pastki menyuga sig'magan hamma bo'lim. */
function openMenu() {
  const u = state.user;
  const path = currentPath();
  const body = u
    ? html`${NAV[u.role].slice(TABS[u.role]).map((n) => link(path, n))}${MORE[u.role].map((n) => link(path, n))}
        ${[...NAV[u.role], ...MORE[u.role]].some(([p]) => p === '/account') ? '' : link(path, ['/account', 'user', 'Profil'])}
        ${canInstall() ? html`<button data-act="install">${icon('download')}<span>${t("Ilovani o'rnatish")}</span></button>` : ''}
        <button class="out" data-act="logout">${icon('out')}<span>${t('Chiqish')}</span></button>`
    : html`<a href="#/services">${icon('tag')}<span>${t('Xizmatlar')}</span></a><a href="#/#how">${icon('list')}<span>${t('Qanday ishlaydi')}</span></a>
        <a href="#/#contact">${icon('mail')}<span>${t('Aloqa')}</span></a><a href="#/register">${icon('user')}<span>${t("Ro'yxatdan o'tish")}</span></a>`;
  const dark = window.sjTheme.resolved() === 'dark';
  modal(html`<h3>${t('Menyu')}</h3><nav class="menu-list">${body}<button data-act="theme">${icon(dark ? 'sun' : 'moon')}<span>${dark ? t('Yorug\' rejim') : t('Qorong\'i rejim')}</span></button></nav>`);
}

/** Buyruqlar paneli ro'yxati: foydalanuvchi roliga mos sahifalar + umumiy amallar. */
function paletteItems() {
  const u = state.user, dark = window.sjTheme.resolved() === 'dark';
  const pages = u ? [...NAV[u.role], ...MORE[u.role], ...(NAV[u.role].some(([p]) => p === '/account') || MORE[u.role].some(([p]) => p === '/account') ? [] : [['/account', 'user', 'Profil']])]
    : [['/', 'home', 'Bosh sahifa'], ['/services', 'tag', 'Xizmatlar'], ['/login', 'user', 'Kirish'], ['/register', 'plus', "Ro'yxatdan o'tish"]];
  const items = pages.map(([p, ic, label]) => ({ ic, label: t(label), hint: t('Sahifa'), run: () => go(p) }));
  if (u?.role === 'customer') items.unshift({ ic: 'plus', label: t('Yangi buyurtma'), hint: t('Amal'), run: () => go('/order') });
  items.push({ ic: dark ? 'sun' : 'moon', label: dark ? t("Yorug' rejim") : t("Qorong'i rejim"), hint: t('Amal'), keys: 'theme dark light', run: () => act.theme() });
  for (const [code, name] of Object.entries(LANGS)) if (code !== lang) items.push({ ic: 'globe', label: name, hint: t('Til'), keys: 'language til язык', run: () => { const sel = document.querySelector('#header .lang'); sel.value = code; inputs['ui-lang'](sel); } });
  if (canInstall()) items.push({ ic: 'download', label: t("Ilovani o'rnatish"), hint: t('Amal'), keys: 'install pwa app', run: () => act.install() });
  if (u) items.push({ ic: 'out', label: t('Chiqish'), hint: t('Amal'), keys: 'logout sign out', run: () => act.logout(null, { preventDefault() {} }) });
  return items;
}

let renderToken = 0;
let shownPath = null;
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
    main.classList.toggle('enter', shownPath !== path);
    shownPath = path;
    main.innerHTML = (v.html || v).s;
    window.scrollTo(0, 0);
    if (v.mount) v.mount(main);
    effects(main);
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
inputs['ui-lang'] = async (el) => {
  const keepFocus = document.activeElement === el;           // faqat o'zi tanlagan bo'lsa fokus qaytariladi (panel ochiq bo'lsa tegilmaydi)
  setLang(el.value);
  if (state.user) { try { await patch('/api/account/profile', { lang: el.value }); } catch { /* tilni saqlab bo'lmadi: sahifa baribir almashadi */ } }
  await render();
  if (keepFocus) document.querySelector('#header .lang')?.focus();          // klaviatura bilan tanlaganda fokus yo'qolmasin
};
act.reload = () => render();
act.menu = () => openMenu();
act.skip = (el, ev) => { ev.preventDefault(); main.focus(); };
act.theme = () => {
  window.sjTheme.set(window.sjTheme.resolved() === 'dark' ? 'light' : 'dark');
  chrome(currentPath());
  if (document.querySelector('.menu-list')) openMenu();          // varaqdagi yozuv ham yangilansin
};
act['modal-close'] = () => closeModal();
act.palette = () => openPalette(paletteItems);
act.logout = async (el, ev) => {
  ev.preventDefault();
  try { await post('/api/auth/logout'); } catch { /* chiqish baribir davom etadi */ }
  state.user = null; state.unread = 0;
  go('/');
  await render();
};

document.addEventListener('click', async (e) => {
  if (e.target.closest('.menu-list a')) closeModal();            // joriy sahifa tanlansa ham varaq yopiladi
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
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !paletteOpen() && !document.getElementById('modal'))) { e.preventDefault(); openPalette(paletteItems); }
});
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
  initPwa();
  try { await Promise.all([loadMe(), loadCatalog()]); } catch (e) {
    if (e instanceof ApiError && e.status === 0) { chrome('/'); main.innerHTML = offlineScreen().s; return; }
    console.error(e);
  }
  if (state.user && location.hash === '' ) go(HOME[state.user.role]);
  await render();
})();

