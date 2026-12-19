// Ilovani yuklab olish sahifasi: qurilma tasviri, o'rnatish tugmasi, har bir platforma uchun yo'riqnoma.
import { act } from './bus.js';
import { html, icon, state, t, toast } from './core.js';
import { canInstall, isIOS, onInstallChange, standalone } from './pwa.js';
import { logo } from './logo.js';

const platform = () => (isIOS() ? 'ios' : /android/i.test(navigator.userAgent) ? 'android' : 'desktop');

const STEPS = () => ({
  android: [['menu', t('Chrome menyusini oching (⋮)')], ['download', t('"Ilovani o\'rnatish" yoki "Bosh ekranga qo\'shish" ni tanlang')], ['check', t('Tasdiqlang — belgi bosh ekranda paydo bo\'ladi')]],
  ios: [['out', t('Safari pastidagi "Ulashish" tugmasini bosing')], ['plus', t('"Bosh ekranga" (Add to Home Screen) ni tanlang')], ['check', t('"Qo\'shish" tugmasini bosing')]],
  desktop: [['search', t('Manzil satrining o\'ng chetidagi "o\'rnatish" belgisini bosing')], ['download', t('Yoki brauzer menyusidan "SARANJOM ni o\'rnatish" ni tanlang')], ['check', t('Ilova alohida oynada ochiladi va ish stolida belgisi bo\'ladi')]],
});

async function appPage() {
  const now = platform(), steps = STEPS();
  const tabs = [['android', 'Android'], ['ios', 'iPhone / iPad'], ['desktop', t('Kompyuter')]];
  const cta = () => (standalone() ? html`<p class="app-ok">${icon('check', 20)} ${t('SARANJOM ilova sifatida ochilgan')}</p>`
    : canInstall() ? html`<button class="btn lg" data-act="install">${icon('download', 20)} ${t("Ilovani o'rnatish")}</button>`
      : html`<a class="btn lg" href="#how-install" data-act="app-steps">${icon('download', 20)} ${t("Qanday o'rnatiladi?")}</a>`);
  return {
    title: t('Ilovani yuklab olish'),
    mount: () => onInstallChange(() => { const box = document.getElementById('app-cta'); if (box) box.innerHTML = cta().s; }),
    html: html`<section class="app-hero">
      <div class="app-copy"><span class="eyebrow">${icon('download', 15)} ${t('Ilova')}</span><h1>${t('SARANJOM — bosh ekraningizda')}</h1>
        <p class="lead">${t("Bir bosishda oching: to'liq ekran, tez yuklanadi, internet yo'q joyda ham ochiladi. Telefon, planshet va kompyuterda ishlaydi.")}</p>
        <div id="app-cta" class="row gap wrap">${cta()}</div>
        <div class="row gap wrap app-share"><button class="btn ghost" data-act="copy-link">${icon('route', 18)} ${t('Havolani nusxalash')}</button>${navigator.share ? html`<button class="btn ghost" data-act="share-link">${icon('out', 18)} ${t('Ulashish')}</button>` : ''}</div>
        <p class="muted app-note">${icon('shield', 15)} ${t("Do'kondan emas — brauzer orqali o'rnatiladi (PWA): yangilanishlar avtomatik, qo'shimcha hajm deyarli yo'q.")}</p></div>
      <div class="devices" aria-hidden="true">
        <div class="laptop" data-tilt="4"><div class="screen"><img src="/img/shot-wide.jpg" alt="" width="1280" height="720"></div><div class="base"></div></div>
        <div class="phone" data-tilt="7"><div class="notch"></div><img src="/img/shot-narrow.jpg" alt="" width="390" height="844"><span class="phone-logo">${logo(34)}</span></div>
      </div></section>
    <section><h2>${t('Nega ilova sifatida?')}</h2>
      <div class="grid feat-grid">${[['bolt', t('Tez'), t("Bosh ekrandan bir bosishda ochiladi, sahifalar tez yuklanadi")], ['globe', t("Internet yo'q joyda ham"), t("Dastur qobig'i qurilmada saqlanadi; ulanish tiklansa o'zi yangilanadi")],
        ['lock', t('Xavfsiz'), t("Shaxsiy ma'lumot qurilmada keshlanmaydi; barmoq izi yoki yuz bilan kirish mumkin")], ['star', t('Doim yangi'), t("Yangilanish do'konsiz, avtomatik keladi")]]
        .map(([ic, h, p]) => html`<div class="feat" data-reveal data-tilt="5"><span class="ic-bub">${icon(ic, 22)}</span><h3>${h}</h3><p>${p}</p></div>`)}</div></section>
    <section id="how-install"><h2>${t("Qanday o'rnatiladi?")}</h2>
      <div class="tabs app-tabs" role="tablist">${tabs.map(([k, label]) => html`<button type="button" role="tab" class="app-tab ${k === now ? 'on' : ''}" data-act="app-tab" data-k="${k}" aria-selected="${k === now}">${label}</button>`)}</div>
      ${tabs.map(([k]) => html`<ol class="app-steps" data-panel="${k}" ${k === now ? '' : 'hidden'}>${steps[k].map(([ic, text], i) => html`<li><span class="n">${i + 1}</span><span class="ic-bub sm">${icon(ic, 18)}</span><span>${text}</span></li>`)}</ol>`)}
      ${state.user ? '' : html`<p class="center"><a class="btn" href="#/register">${t("Ro'yxatdan o'tish")}</a></p>`}</section>`,
  };
}
act['app-tab'] = (el) => {
  document.querySelectorAll('.app-tab').forEach((b) => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  document.querySelectorAll('.app-steps').forEach((o) => { o.hidden = o.dataset.panel !== el.dataset.k; });
};
act['app-steps'] = (el, e) => { e.preventDefault(); document.getElementById('how-install')?.scrollIntoView({ behavior: 'smooth' }); };
act['copy-link'] = async () => { try { await navigator.clipboard.writeText(location.origin); toast(t('Havola nusxalandi')); } catch { toast(location.origin); } };
act['share-link'] = () => navigator.share({ title: 'SARANJOM', url: location.origin }).catch(() => {});

export const appRoutes = [{ path: '/app', render: appPage }];
