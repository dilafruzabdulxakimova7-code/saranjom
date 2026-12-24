// PWA: xizmat ishchisini ulash, yangilanish xabari, o'rnatish tugmasi, internet yo'qligi haqida xabar.
import { act, refresh } from './bus.js';
import { html, icon, modal, t, toast } from './core.js';

let deferred = null;                      // brauzerning "o'rnatish" taklifi (Chrome, Edge, Android)
const listeners = new Set();
export const onInstallChange = (fn) => listeners.add(fn);
const changed = () => listeners.forEach((fn) => fn());

export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const canInstall = () => !!deferred && !standalone();

export function initPwa() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; changed(); });
  window.addEventListener('appinstalled', () => { deferred = null; toast(t("Ilova o'rnatildi")); changed(); });

  const bar = document.getElementById('net');
  const paint = () => { bar.textContent = t("Internet yo'q. Ko'rsatilgan ma'lumotlar eskirgan bo'lishi mumkin"); bar.hidden = navigator.onLine; };
  window.addEventListener('offline', paint);
  window.addEventListener('online', () => { paint(); toast(t('Internet qayta ulandi')); refresh(); });
  window.addEventListener('sj-net-down', () => { bar.textContent = t("Internet yo'q. Ko'rsatilgan ma'lumotlar eskirgan bo'lishi mumkin"); bar.hidden = false; });
  window.addEventListener('sj-net-up', () => { bar.hidden = true; });
  paint();

  if (!('serviceWorker' in navigator)) return;
  // Qobiqni oldindan keshlash (~40 fayl) sahifa to'liq chizilgandan keyin boshlanadi: birinchi ochilish tarmog'ini band qilmaydi
  const register = () => setTimeout(() => navigator.serviceWorker.register('/sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) toast(t('Yangi versiya tayyor. Sahifani yangilang'), 'ok');
      });
    });
  }).catch(() => { /* HTTP yoki cheklangan brauzer: dastur xizmat ishchisiz ham ishlaydi */ }), 1500);
  if (document.readyState === 'complete') register(); else window.addEventListener('load', register, { once: true });
}

act.install = async () => {
  if (deferred) {
    deferred.prompt();
    await deferred.userChoice.catch(() => {});
    deferred = null;
    changed();
  } else if (isIOS()) modal(iosHelp());
};

const iosHelp = () => html`<h3>${t("Bosh ekranga qo'shish")}</h3><ol class="ios-steps"><li>${t('Safari pastidagi "Ulashish" tugmasini bosing')}</li><li>${t('"Bosh ekranga" (Add to Home Screen) ni tanlang')}</li><li>${t('"Qo\'shish" tugmasini bosing')}</li></ol>`;

/** Profil sahifasidagi karta: o'rnatilgan, o'rnatish mumkin, iOS yo'riqnomasi yoki umumiy maslahat. */
export const installCard = () => html`<div class="card pwa-card"><div class="row gap"><span class="ic-bub">${icon('download')}</span><div class="grow"><h3>${t('Ilova sifatida o\'rnatish')}</h3>
  <p class="muted">${standalone() ? t("SARANJOM ilova sifatida ochilgan") : t("Bosh ekranda belgisi bo'ladi, to'liq ekranda ochiladi va tezroq yuklanadi")}</p></div></div>
  ${standalone() ? '' : canInstall() ? html`<button class="btn" data-act="install">${icon('download', 18)} ${t('Ilovani o\'rnatish')}</button>`
    : isIOS() ? html`<button class="btn ghost" data-act="install">${t("Qanday o'rnatiladi?")}</button>` : html`<small>${t('Brauzer menyusidan "Ilovani o\'rnatish" yoki "Bosh ekranga qo\'shish" ni tanlang')}</small>`}</div>`;

/** Internet yo'q paytida ilova ochilsa: foydalanuvchini "chiqib ketgan" deb ko'rsatmaslik uchun alohida ekran. */
export const offlineScreen = () => html`<div class="empty offline-screen"><div class="empty-ic">${icon('globe', 40)}</div><h2>${t("Internet yo'q")}</h2><p class="muted">${t("Ulanishni tekshiring va qayta urinib ko'ring. Ulanish tiklangach, sahifa o'zi yangilanadi")}</p><button class="btn" data-act="reload-page">${t('Qayta urinish')}</button></div>`;
act['reload-page'] = () => location.reload();
