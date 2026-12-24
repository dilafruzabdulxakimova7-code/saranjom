// Ilova qobig'i: marshrutlash, navigatsiya, til, bildirishnomalar.
import { act, forms, inputs, setRerender } from './bus.js';
import { ApiError, HOME, LANGS, langWasChosen, closeModal, get, go, html, icon, lang, loadCatalog, loadMe, modal, post, raw, setLang, state, submitForm, t, toast, patch } from './core.js';
import { publicRoutes } from './views-public.js';
import { applyDisplayPrefs } from './prefs.js';
import { sharedRoutes } from './views-shared.js';
import { effects, labelTables, skeleton, tiltEffects } from './ui.js';
import { openPalette, paletteOpen } from './palette.js';
import { logo } from './logo.js';
import { closeDrawer, drawerOpen } from './drawer.js';
import { canInstall, initPwa, offlineScreen, onInstallChange } from './pwa.js';

const ROUTES = [...publicRoutes, ...sharedRoutes];
const main = document.getElementById('main');

function compile(pattern) {
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  return { rx, keys };
}
ROUTES.forEach((r) => Object.assign(r, compile(r.path)));

// Rol bo'limlari faqat kerak bo'lganda yuklanadi: mehmon admin va tozalovchi kodini yuklab olmaydi, til lug'ati ham faqat tanlangani.
// Jadval (fayllar import zanjiri bilan) early.js da turadi; har fayl o'z yo'llarini `...Routes` nomli massivda eksport qiladi.
const SECTIONS = window.sjSections;
const sectionLoads = {};
const registered = new WeakSet();
const loaded = {};                                          // yuklangan modullar (chiqishda joylashuv ulashishni to'xtatish uchun)
function loadSection(path) {
  const key = path.split('/')[1];
  if (!Object.hasOwn(SECTIONS, key)) return null;
  const files = SECTIONS[key];
  return (sectionLoads[key] ||= Promise.all(files.map((f) => loaded[f] || import(`./${f}.js`).then((m) => (loaded[f] = m)))).then((mods) => {
    for (const m of mods) for (const [name, list] of Object.entries(m)) {
      if (!name.endsWith('Routes') || registered.has(list)) continue;
      registered.add(list);
      list.forEach((r) => Object.assign(r, compile(r.path)));
      ROUTES.push(...list);
    }
  }).catch((e) => { delete sectionLoads[key]; throw e; }));
}

const currentPath = () => (location.hash.slice(1).split('?')[0].split('#')[0] || '/');
const currentQuery = () => new URLSearchParams(location.hash.split('?')[1] || '');

// [yo'l, belgi, nom, telefondagi qisqa nom]
const NAV = {
  customer: [['/customer', 'home', 'Bosh sahifa', 'Asosiy'], ['/order', 'plus', 'Buyurtma'], ['/customer/bookings', 'list', 'Buyurtmalarim', 'Tarix'], ['/chat', 'chat', 'Xabarlar'], ['/account', 'user', 'Profil'],
    ['/customer/addresses', 'pin', 'Manzillarim'], ['/customer/payments', 'cash', "To'lovlar"], ['/customer/documents', 'log', 'Hujjatlar']],
  cleaner: [['/cleaner', 'home', 'Bosh sahifa', 'Asosiy'], ['/cleaner/offers', 'tag', 'Takliflar'], ['/cleaner/jobs', 'list', 'Ishlarim'], ['/cleaner/schedule', 'calendar', 'Jadval'], ['/cleaner/earnings', 'cash', 'Daromad'], ['/chat', 'chat', 'Xabarlar'], ['/cleaner/profile', 'user', 'Profil'],
    ['/cleaner/payouts', 'repeat', 'Hisob-kitob'], ['/cleaner/documents', 'log', 'Hujjatlar']],
  admin: [['/admin', 'chart', 'Panel'], ['/admin/analytics', 'trend', 'Tahlil'], ['/admin/map', 'map', 'Xarita'], ['/admin/bookings', 'list', 'Buyurtmalar'], ['/admin/cleaners', 'users', 'Tozalovchilar', 'Arizalar'], ['/admin/users', 'user', 'Foydalanuvchilar', 'Hisoblar'], ['/admin/catalog', 'tag', 'Katalog'],
    ['/admin/payments', 'cash', "To'lovlar"], ['/admin/payouts', 'repeat', 'Hisob-kitob'], ['/admin/contracts', 'shield', 'Shartnomalar'], ['/admin/complaints', 'flag', 'Shikoyatlar'], ['/admin/reviews', 'star', 'Sharhlar'], ['/admin/messages', 'mail', 'Xabarlar'], ['/admin/audit', 'log', 'Jurnal'], ['/chat', 'chat', 'Chatlar'], ['/admin/settings', 'cog', 'Sozlamalar']],
};
const MORE = { customer: [['/notifications', 'bell', 'Bildirishnomalar'], ['/app', 'download', 'Ilovani yuklab olish'], ['/demo', 'info', "Qo'llanma"]], cleaner: [['/cleaner/reviews', 'star', 'Sharhlar'], ['/notifications', 'bell', 'Bildirishnomalar'], ['/account', 'cog', 'Sozlamalar'], ['/app', 'download', 'Ilovani yuklab olish'], ['/demo', 'info', "Qo'llanma"]], admin: [['/notifications', 'bell', 'Bildirishnomalar'], ['/account', 'cog', 'Profil'], ['/app', 'download', 'Ilovani yuklab olish'], ['/demo', 'info', "Qo'llanma"]] };
// Telefonning pastki menyusiga sig'adigan bo'limlar; qolganlari "Yana" varag'ida
const TABS = { customer: 4, cleaner: 4, admin: 4 };
// Telefondagi dock: chap-o'ng ikkitadan (o'rtada logotip-orb launcher ochadi)
const DOCK = { customer: ['/customer', '/order', '/customer/bookings', '/chat'], cleaner: ['/cleaner', '/cleaner/offers', '/cleaner/jobs', '/cleaner/schedule'], admin: ['/admin', '/admin/analytics', '/admin/bookings', '/admin/cleaners'] };
// Admin menyusidagi guruhlar: [NAV'dagi boshlanish tartibi, nomi]
const GROUPS = { admin: [[0, 'Asosiy'], [3, 'Boshqaruv'], [10, 'Moderatsiya'], [13, 'Tizim']] };

const ROOTS = ['/customer', '/cleaner', '/admin'];
function active(path, item) { return path === item || (!ROOTS.includes(item) && path.startsWith(item + '/')); }
const link = (path, [p, ic, label, short], useShort) => html`<a href="#${p}" class="${active(path, p) ? 'on' : ''}" data-tip="${t(label)}" ${active(path, p) ? raw('aria-current="page"') : ''}>${icon(ic)}<span>${t((useShort && short) || label)}</span></a>`;
const themeButton = () => {
  const dark = window.sjTheme.resolved() === 'dark';
  return html`<button class="icon-btn" data-act="theme" aria-label="${dark ? t('Yorug\' rejim') : t('Qorong\'i rejim')}">${icon(dark ? 'sun' : 'moon')}</button>`;
};

/** Sayt yuqorisidagi e'lon / texnik ishlar paneli (administrator sozlamalaridan). Yopilsa, shu sessiya davomida qaytmaydi. */
async function paintNotice() {
  const box = document.getElementById('notice');
  let cat;
  try { cat = await loadCatalog(); } catch { return; }
  const g = cat.settings.general, a = cat.settings.announcement, items = [];
  if (g.maintenance) items.push(['warn', g[`maintenance_${lang}`] || g.maintenance_uz || t("Texnik ishlar olib borilmoqda. Buyurtma berish vaqtincha yopiq")]);
  if (a.on) items.push([a.kind, a[`text_${lang}`] || a.text_uz]);
  const key = JSON.stringify(items);
  if (!items.length || sessionStorage.getItem('sjNoticeOff') === key) { box.hidden = true; return; }
  box.className = `notice-bar ${items[0][0]}`;
  box.dataset.key = key;
  box.innerHTML = html`<span>${items.map(([, text]) => text).join(' · ')}</span><button type="button" data-act="notice-close" aria-label="${t('Yopish')}">×</button>`.s;
  box.hidden = false;
}
act['notice-close'] = () => { const box = document.getElementById('notice'); try { sessionStorage.setItem('sjNoticeOff', box.dataset.key); } catch { /* private rejim */ } box.hidden = true; };
window.addEventListener('sj-catalog', () => { sessionStorage.removeItem('sjNoticeOff'); paintNotice(); });

const ROLE_NAME = { customer: 'Mijoz', cleaner: 'Tozalovchi', admin: 'Administrator' };
const allItems = (role) => [...NAV[role], ...MORE[role], ...(NAV[role].some(([p]) => p === '/account') || MORE[role].some(([p]) => p === '/account') ? [] : [['/account', 'user', 'Profil']])];
let sideKey = '';

function sideHtml(u) {
  const groups = GROUPS[u.role] || [];
  const items = NAV[u.role].map((n, i) => html`${groups.filter(([at]) => at === i).map(([, label]) => html`<span class="side-label">${t(label)}</span>`)}${link('', n)}`);
  return html`<div class="side-user"><span class="avatar">${u.full_name.trim()[0].toUpperCase()}</span><div class="su-text"><b>${u.full_name}</b><small>${t(ROLE_NAME[u.role])}</small></div></div>
    <nav class="side-nav" aria-label="${t('Menyu')}"><span class="side-pill" aria-hidden="true"></span>${items}<hr>${MORE[u.role].map((n) => link('', n))}</nav>
    <div class="side-foot">
      <button type="button" class="side-toggle" data-act="rail" data-tip="${t("Yig'ish")}" aria-label="${t('Yon panelni kengaytirish yoki yig\'ish')}">${icon('back')}<span>${t("Yig'ish")}</span></button>
      <a href="#/" data-act="logout" class="out" data-tip="${t('Chiqish')}">${icon('out')}<span>${t('Chiqish')}</span></a>
    </div>`.s;
}

/** Faol bo'limni belgilaydi va sirpanuvchi indikatorni suradi (yon panel qayta chizilmaydi — shuning uchun silliq harakatlanadi). */
function syncNav(path) {
  document.querySelectorAll('.side-nav a[href], #tabs a[href]').forEach((a) => {
    const item = a.getAttribute('href').slice(1), on = active(path, item);
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  movePill();
  revealActive();
}
function movePill() {
  const nav = document.querySelector('.side-nav');
  if (!nav) return;
  const on = nav.querySelector('a.on');
  nav.style.setProperty('--po', on ? 1 : 0);
  if (on) { nav.style.setProperty('--py', `${on.offsetTop}px`); nav.style.setProperty('--ph', `${on.offsetHeight}px`); }
}
/** Faol bo'lim ko'rinib turishi uchun yon panel ichida skroll (panel baland bo'lmagan ekranda ichkarida skroll qilinadi). */
function revealActive() {
  const nav = document.querySelector('.side-nav'), on = nav?.querySelector('a.on');
  if (!on) return;
  const top = on.offsetTop, bottom = top + on.offsetHeight;
  if (top < nav.scrollTop + 12) nav.scrollTop = Math.max(0, top - 12); else if (bottom > nav.scrollTop + nav.clientHeight - 16) nav.scrollTop = bottom - nav.clientHeight + 16;
}
{ // Yig'ilgan panelda yorliq. `.side` ichida backdrop-filter bor, shuning uchun `position: fixed` unda ishlamaydi va qirqiladi — bitta global element ishlatiladi.
  let tip = null;
  const hide = () => { tip?.remove(); tip = null; };
  const show = (el) => {
    hide();
    if (document.body.classList.contains('rail-wide') || innerWidth < 700 || !el.dataset.tip) return;
    const r = el.getBoundingClientRect();
    tip = Object.assign(document.createElement('div'), { className: 'side-tip', textContent: el.dataset.tip });
    tip.setAttribute('role', 'tooltip');
    document.body.append(tip);
    tip.style.top = `${r.top + r.height / 2}px`;
    tip.style.left = `${r.right + 12}px`;
  };
  const target = (e) => e.target.closest?.('.side [data-tip]');
  document.addEventListener('mouseover', (e) => { const el = target(e); if (el) show(el); else hide(); });
  document.addEventListener('focusin', (e) => { const el = target(e); if (el) show(el); else hide(); });
  document.addEventListener('focusout', hide);
  document.addEventListener('click', hide);
  document.addEventListener('scroll', hide, true);
}
window.addEventListener('resize', () => { movePill(); revealActive(); });   // oyna kichraysa ham joriy bo'lim ko'rinsin

function chrome(path) {
  const u = state.user;
  document.body.dataset.role = u?.role || 'customer';
  const unread = state.unread ? (state.unread > 9 ? '9+' : state.unread) : '';
  document.getElementById('header').innerHTML = html`
    <a href="#/" class="logo" aria-label="SARANJOM">${logo(36)}<span class="logo-word hide-xs">SARANJOM</span></a>
    <nav class="top-links">${u ? '' : html`<a href="#/services">${t('Xizmatlar')}</a><a href="#/#how">${t('Qanday ishlaydi')}</a><a href="#/app">${t('Ilova')}</a><a href="#/#contact">${t('Aloqa')}</a>`}</nav>
    <div class="head-right">
      <button class="search-pill" data-act="palette" aria-label="${t('Qidirish va buyruqlar')}">${icon('search', 18)}<span>${t('Qidirish...')}</span><kbd>Ctrl K</kbd></button>
      <button class="icon-btn hide-s" data-act="palette" aria-label="${t('Qidirish va buyruqlar')}" title="Ctrl+K">${icon('search')}</button>
      <button class="install-pill ${canInstall() ? 'on' : ''}" data-act="install">${icon('download', 16)} ${t('Ilova')}</button>
      <span class="${u ? '' : 'hide-xs'}">${themeButton()}</span>
      <select class="lang" data-change="ui-lang" aria-label="${t('Til')}">${Object.keys(LANGS).map((l) => html`<option value="${l}" ${l === lang ? 'selected' : ''}>${l.toUpperCase()}</option>`)}</select>
      ${u ? html`<a href="#/notifications" class="bell" aria-label="${t('Bildirishnomalar')}">${icon('bell')}${unread ? html`<b>${unread}</b>` : ''}</a>
        <a href="#/account" class="avatar hide-s" title="${u.full_name}">${u.full_name.trim()[0].toUpperCase()}</a>`
        : html`<a href="#/login" class="btn ghost sm">${t('Kirish')}</a><a href="#/register" class="btn sm hide-s">${t("Ro'yxatdan o'tish")}</a>
          <button class="icon-btn hide-l" data-act="launcher" aria-label="${t('Menyu')}">${icon('menu')}</button>`}
    </div>`.s;
  document.querySelector('.skip').textContent = t("Asosiy qismga o'tish");
  const side = document.getElementById('side');
  const tabs = document.getElementById('tabs');
  if (u) {
    const key = `${u.id}|${u.role}|${lang}`;
    side.hidden = false;
    if (key !== sideKey) { side.innerHTML = sideHtml(u); sideKey = key; }
    const dock = DOCK[u.role].map((p) => allItems(u.role).find(([x]) => x === p));
    const dockLink = (n) => link('', n, true);
    tabs.hidden = false;
    tabs.className = 'dock';
    tabs.innerHTML = html`<nav class="dock-in" aria-label="${t('Menyu')}">${dock.slice(0, 2).map(dockLink)}<button type="button" class="orb" data-act="launcher" aria-label="${t('Menyu')}" aria-haspopup="dialog">${logo(52)}${unread ? html`<b class="orb-badge">${unread}</b>` : ''}</button>${dock.slice(2).map(dockLink)}</nav>`.s;
  } else { side.hidden = true; sideKey = ''; tabs.hidden = true; }
  document.body.classList.toggle('has-side', !!u);
  syncNav(path);
}

// ---------- Launcher: telefon va planshetdagi to'liq ekranli bo'limlar paneli (orb bosilganda) ----------
let launcher = null;
function openLauncher() {
  if (launcher) return closeLauncher();
  const u = state.user, path = currentPath(), dark = window.sjTheme.resolved() === 'dark';
  const groups = u ? (GROUPS[u.role] || [[0, '']]).map(([from, label], gi, arr) => [label, NAV[u.role].slice(from, arr[gi + 1]?.[0] ?? undefined)]) : [['', [['/', 'home', 'Bosh sahifa'], ['/services', 'tag', 'Xizmatlar'], ['/app', 'download', 'Ilova'], ['/login', 'user', 'Kirish'], ['/register', 'plus', "Ro'yxatdan o'tish"]]]];
  if (u) groups.push(['', allItems(u.role).filter((x) => !NAV[u.role].includes(x))]);
  let n = 0;
  const tile = ([p, ic, label, short]) => html`<a class="lc-item ${active(path, p) ? 'on' : ''}" href="#${p}" style="--i:${n++}"><span class="lc-ic">${icon(ic, 22)}</span><span>${t(label)}</span></a>`;
  const wrap = document.createElement('div');
  wrap.className = 'launcher';
  wrap.id = 'launcher';
  wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', t('Menyu'));
  wrap.innerHTML = html`${u ? html`<div class="lc-top"><span class="avatar">${u.full_name.trim()[0].toUpperCase()}</span><div class="grow"><b>${u.full_name}</b><small>${t(ROLE_NAME[u.role])}</small></div></div>` : ''}
    <div class="lc-actions"><button class="lc-pill" data-act="palette">${icon('search', 18)} ${t('Qidirish')}</button><button class="lc-pill" data-act="theme">${icon(dark ? 'sun' : 'moon', 18)} ${dark ? t("Yorug' rejim") : t("Qorong'i rejim")}</button>
      ${Object.entries(LANGS).filter(([c]) => c !== lang).map(([c, name]) => html`<button class="lc-pill" data-act="lang-pick" data-lang="${c}">${icon('globe', 18)} ${name}</button>`)}
      ${canInstall() ? html`<button class="lc-pill" data-act="install">${icon('download', 18)} ${t("Ilovani o'rnatish")}</button>` : ''}
      ${u ? html`<button class="lc-pill danger" data-act="logout">${icon('out', 18)} ${t('Chiqish')}</button>` : ''}</div>
    ${groups.map(([label, items]) => items.length ? html`${label ? html`<div class="lc-group">${t(label)}</div>` : ''}<div class="lc-grid">${items.map(tile)}</div>` : '').filter(Boolean)}
    <button class="orb-close" data-act="launcher" aria-label="${t('Yopish')}">${logo(52)}</button>`.s;
  document.body.appendChild(wrap);
  document.body.classList.add('no-scroll');
  launcher = wrap;
  wrap.addEventListener('click', (e) => { if (e.target.closest('a.lc-item, [data-act="palette"], [data-act="theme"], [data-act="lang-pick"], [data-act="install"], [data-act="logout"]')) closeLauncher(); });
  wrap.querySelector('.lc-item')?.focus();
}
function closeLauncher() {
  if (!launcher) return;
  const el = launcher;
  launcher = null;
  el.classList.add('out');
  document.body.classList.remove('no-scroll');
  setTimeout(() => el.remove(), 170);
}
act.launcher = () => openLauncher();
act['lang-pick'] = (el) => { const sel = document.querySelector('#header .lang'); sel.value = el.dataset.lang; return inputs['ui-lang'](sel); };
act.rail = () => {
  const wide = document.body.classList.toggle('rail-wide');
  try { localStorage.setItem('sjRail', wide ? '1' : '0'); } catch { /* private rejim */ }
  setTimeout(movePill, 360);
};
{ // `rail-wide` — panel HAQIQATAN keng degani: 1100px dan tor ekranda u har doim yig'ilgan, tanlov esa saqlanib qoladi
  const roomy = matchMedia('(min-width: 1100px)');
  const apply = () => {
    let wide = roomy.matches;
    try { if (localStorage.getItem('sjRail') === '0') wide = false; } catch { /* private rejim */ }
    document.body.classList.toggle('rail-wide', wide);
    movePill();
  };
  roomy.addEventListener('change', apply);
  apply();
}
// dock ustidan tepaga surish — launcher ochiladi
{ let y0 = null;
  document.addEventListener('touchstart', (e) => { y0 = e.target.closest('#tabs') ? e.touches[0].clientY : null; }, { passive: true });
  document.addEventListener('touchmove', (e) => { if (y0 !== null && y0 - e.touches[0].clientY > 36) { y0 = null; openLauncher(); } }, { passive: true }); }

/** Buyruqlar paneli ro'yxati: foydalanuvchi roliga mos sahifalar + umumiy amallar. */
function paletteItems() {
  const u = state.user, dark = window.sjTheme.resolved() === 'dark';
  const pages = u ? allItems(u.role) : [['/', 'home', 'Bosh sahifa'], ['/services', 'tag', 'Xizmatlar'], ['/demo', 'info', "Qo'llanma"], ['/app', 'download', 'Ilovani yuklab olish'], ['/login', 'user', 'Kirish'], ['/register', 'plus', "Ro'yxatdan o'tish"]];
  const items = pages.map(([p, ic, label]) => ({ ic, label: t(label), hint: t('Sahifa'), run: () => go(p) }));
  if (u?.role === 'customer') items.unshift({ ic: 'plus', label: t('Yangi buyurtma'), hint: t('Amal'), run: () => go('/order') });
  items.push({ ic: dark ? 'sun' : 'moon', label: dark ? t("Yorug' rejim") : t("Qorong'i rejim"), hint: t('Amal'), keys: 'theme dark light', run: () => act.theme() });
  for (const [code, name] of Object.entries(LANGS)) if (code !== lang) items.push({ ic: 'globe', label: name, hint: t('Til'), keys: 'language til язык', run: () => act['lang-pick']({ dataset: { lang: code } }) });
  if (canInstall()) items.push({ ic: 'download', label: t("Ilovani o'rnatish"), hint: t('Amal'), keys: 'install pwa app', run: () => act.install() });
  if (u) items.push({ ic: 'out', label: t('Chiqish'), hint: t('Amal'), keys: 'logout sign out', run: () => act.logout(null, { preventDefault() {} }) });
  return items;
}

// jadvallar keyinroq to'ldirilishi ham mumkin (masalan, xarita yonidagi tumanlar), shuning uchun kuzatib boriladi
new MutationObserver(() => labelTables(main)).observe(main, { childList: true, subtree: true });
let renderToken = 0;
let shownPath = null;
async function render() {
  const token = ++renderToken;
  closeModal();
  closeLauncher();
  closeDrawer(false);
  const path = currentPath();
  try { await loadSection(path); } catch {
    if (token === renderToken) main.innerHTML = html`<div class="empty"><h2>${t('Xatolik yuz berdi')}</h2><button class="btn" data-act="reload">${t('Qayta urinish')}</button></div>`.s;
    return;
  }
  if (token !== renderToken) return;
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
  paintNotice();
  main.classList.add('loading');
  // sahifa tez kelmasa, bo'sh ekran o'rniga skelet ko'rsatiladi (aniq tezlik hissi)
  const skeletonTimer = setTimeout(() => { if (token === renderToken && shownPath !== path) main.innerHTML = skeleton().s; }, 170);
  try {
    const v = await match.render({ params, query: currentQuery(), path });
    clearTimeout(skeletonTimer);
    if (token !== renderToken) return;
    const swap = () => {
      main.classList.toggle('enter', shownPath !== path);
      shownPath = path;
      main.innerHTML = (v.html || v).s;
      window.scrollTo(0, 0);
      if (v.mount) v.mount(main);
      effects(main);
      tiltEffects(main);
      document.title = (v.title ? v.title + ' · ' : '') + 'SARANJOM';
    };
    const smooth = document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches && shownPath !== path && shownPath !== null;
    let swapped = false;
    const once = () => { if (!swapped) { swapped = true; swap(); } };
    if (smooth) {
      const vt = document.startViewTransition(once);
      vt.ready.catch(() => {}); vt.finished.catch(() => {});          // tez-tez o'tishda oldingisi bekor bo'ladi: bu xato emas
      setTimeout(once, 900);                                          // brauzer qayta chizishni kechiktirsa ham sahifa almashadi
      setTimeout(() => vt.skipTransition(), 650);                     // o'tish hech qachon sahifani bosishdan to'smasin (sekin qurilmada ham)
      try { await vt.updateCallbackDone; } catch { /* o'tish bekor qilindi */ }
      once();
    } else once();
  } catch (e) {
    clearTimeout(skeletonTimer);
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
  await setLang(el.value);
  if (state.user) { try { await patch('/api/account/profile', { lang: el.value }); } catch { /* tilni saqlab bo'lmadi: sahifa baribir almashadi */ } }
  await render();
  if (keepFocus) document.querySelector('#header .lang')?.focus();          // klaviatura bilan tanlaganda fokus yo'qolmasin
};
act.reload = () => render();
act.menu = () => openLauncher();
act.skip = (el, ev) => { ev.preventDefault(); main.focus(); };
act.theme = () => {
  window.sjTheme.set(window.sjTheme.resolved() === 'dark' ? 'light' : 'dark');
  chrome(currentPath());
  if (launcher) { closeLauncher(); openLauncher(); }          // panel ochiq bo'lsa yozuvlar yangilansin
};
act['modal-close'] = () => closeModal();
act.palette = () => openPalette(paletteItems);
act.logout = async (el, ev) => {
  ev.preventDefault();
  loaded['views-track']?.stopShare();              // chiqishdan keyin joylashuv yuborilmaydi
  try { await post('/api/auth/logout'); } catch { /* chiqish baribir davom etadi */ }
  state.user = null; state.unread = 0; state.catalog = null;          // demo bazadan chiqilsa, katalog asosiy bazadan qayta olinadi
  try { localStorage.removeItem('sjRole'); } catch { /* private rejim */ }
  go('/');
  await render();
};

const openDrill = (el) => import('./views-drawers.js').then((m) => m.openByName(el.dataset.drawer, el.dataset.arg));
document.addEventListener('click', async (e) => {
  if (e.target.closest('.menu-list a')) closeModal();            // joriy sahifa tanlansa ham varaq yopiladi
  const modalWrap = e.target.closest('.modal-wrap');
  if (modalWrap && e.target === modalWrap) return closeModal();
  const drill = e.target.closest('[data-drawer]');
  if (drill && !(e.metaKey || e.ctrlKey || e.shiftKey)) { e.preventDefault(); openDrill(drill); return; }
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
  if (e.key === 'Escape') { if (drawerOpen() && !document.getElementById('modal') && !paletteOpen()) closeDrawer(); else closeModal(); }
  const onDrill = document.activeElement?.closest?.('[data-drawer]');
  if (onDrill && (e.key === 'Enter' || e.key === ' ') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(onDrill.tagName)) { e.preventDefault(); openDrill(onDrill); }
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
  applyDisplayPrefs();
  initPwa();
  onInstallChange(() => chrome(currentPath()));
  // ochilayotgan sahifa bo'limi /api/auth/me javobini kutmasdan yuklana boshlaydi (early.js fayllarni allaqachon oldindan yuklagan)
  let hint = '';
  try { hint = localStorage.getItem('sjRole') || ''; } catch { /* private rejim */ }
  loadSection(currentPath() === '/' && hint ? '/' + hint : currentPath())?.catch(() => {});
  try {
    const [, cat] = await Promise.all([loadMe(), loadCatalog()]);
    const first = cat.settings.general.default_language;
    if (!langWasChosen && first !== lang && !/^ru/.test(navigator.language || '')) await setLang(first);          // birinchi tashrif: administrator belgilagan til
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) { chrome('/'); main.innerHTML = offlineScreen().s; return; }
    console.error(e);
  }
  if (state.user && location.hash === '' ) go(HOME[state.user.role]);
  await render();
})();

