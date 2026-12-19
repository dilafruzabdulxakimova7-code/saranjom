// Ko'rinish yordamchilari: rasm, animatsiya, halqa diagramma, oldin/keyin slayderi.
import { fmtNum, html, icon, money, raw, stars, t } from './core.js';
import { inputs } from './bus.js';

// [kengligi, balandligi (taxminiy nisbat uchun), mavjud o'lchamlar]
export const IMG = {"hero-detail": [960, 1200, [480, 960]], "hero-team": [960, 640, [480, 960, 1600]], "home-bright": [960, 540, [480, 960, 1600]], "home-sofa": [960, 1200, [480, 960, 1600]], "home-window": [960, 640, [480, 960, 1600]], "preparing": [960, 640, [480, 960, 1600]], "process-after": [960, 640, [480, 960, 1600]], "process-before": [960, 640, [480, 960, 1600]], "service-deep": [960, 720, [480, 960, 1600]], "service-move": [960, 720, [480, 960, 1600]], "service-office": [960, 720, [480, 960, 1600]], "service-other": [960, 720, [480, 960, 1600]], "service-renovation": [960, 720, [480, 960, 1600]], "service-standard": [960, 720, [480, 960, 1600]], "team": [960, 1200, [480, 960, 1600]], "window-clean": [960, 640, [480, 960, 1600]]};

/** Zamonaviy formatli (AVIF, WebP) responsiv rasm. alt bo'sh bo'lsa rasm bezak sanaladi. */
export function photo(name, alt = '', { sizes = '100vw', cls = '', eager = false } = {}) {
  const [w, h, widths] = IMG[name] || IMG['service-other'];
  const file = IMG[name] ? name : 'service-other';
  const set = (ext) => widths.map((x) => `/img/${file}-${x}.${ext} ${x}w`).join(', ');
  const mid = widths.includes(960) ? 960 : widths[widths.length - 1];
  return html`<picture class="photo ${cls}"><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="/img/${file}-${mid}.webp" width="${w}" height="${h}" alt="${alt}" ${eager ? raw('fetchpriority="high"') : raw('loading="lazy"')} decoding="async"></picture>`;
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let seen;

function countUp(el) {
  const to = +el.dataset.count, dec = +(el.dataset.decimals || 0), suffix = el.dataset.suffix || '';
  const show = (v) => { el.textContent = (dec ? v.toFixed(dec) : fmtNum(v)) + suffix; };
  const start = performance.now(), ms = 900;
  const tick = (now) => {
    const k = Math.min(1, (now - start) / ms);
    show(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(tick); else show(to);
  };
  requestAnimationFrame(tick);
}

/** Bo'limlar ko'ringanda silliq paydo bo'ladi ([data-reveal]) va sonlar sanaladi ([data-count]). Harakatni kamaytirish yoqilgan bo'lsa — animatsiyasiz. */
export function effects(root = document) {
  const items = [...root.querySelectorAll('[data-reveal],[data-count]')];
  if (!items.length) return;
  if (reduced() || !('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('in')); return; }
  seen ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      if (e.target.dataset.count) countUp(e.target);
      seen.unobserve(e.target);
    }
  }, { threshold: 0.15, rootMargin: '0px 0px -30px 0px' });
  document.documentElement.classList.add('reveal-on');
  items.forEach((el, i) => { el.style.setProperty('--i', i % 6); seen.observe(el); });
}

/** Tor ekranda jadval qatorlari kartochkaga aylanadi (CSS): har katakka o'z ustuni nomi yoziladi. */
export function labelTables(root) {
  for (const table of root.querySelectorAll('table.tbl')) {
    const names = [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim());
    for (const tr of table.tBodies[0]?.rows || []) [...tr.cells].forEach((td, i) => { if (td.dataset.label === undefined) td.dataset.label = names[i] || ''; });
  }
}

/** Foiz halqasi: qiymat markazda yoziladi. */
export const ring = (pct, label = '', size = 76) => {
  const r = 15.9155, v = Math.max(0, Math.min(100, Math.round(pct)));
  return html`<span class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="ring-bg" cx="18" cy="18" r="${r}"></circle><circle class="ring-fg" cx="18" cy="18" r="${r}" stroke-dasharray="${v} 100"></circle></svg><b>${label || v + '%'}</b></span>`;
};

/** Oldin/keyin: slayder (range input) bilan boshqariladi — sichqoncha, barmoq va klaviatura ishlaydi. */
export const compare = (before, after, labels) => html`<div class="compare" style="--pos:50%">${after}<div class="compare-before">${before}</div>
  <span class="compare-line" aria-hidden="true"></span><span class="compare-knob" aria-hidden="true">⇆</span>
  <span class="compare-tag b">${labels.before}</span><span class="compare-tag a">${labels.after}</span>
  <input type="range" min="0" max="100" step="1" value="50" data-input="compare" aria-label="${labels.aria}"></div>`;
inputs.compare = (el) => el.closest('.compare').style.setProperty('--pos', el.value + '%');

/** Tozalovchi darajasi (server hisoblaydi: backend/app/levels.py). */
export const LEVELS = { new: 'Yangi', bronze: 'Bronza', silver: 'Kumush', gold: 'Oltin', diamond: 'Brilliant' };
export const levelBadge = (key) => html`<span class="lvl ${key in LEVELS ? key : 'new'}">${icon('award', 14)} ${t(LEVELS[key] || LEVELS.new)}</span>`;

/** Oldingi davrga nisbatan o'zgarish chipi. higherIsBetter=false bo'lsa o'sish yomon hisoblanadi. */
export const delta = (now, prev, higherIsBetter = true) => {
  if (now === prev) return now ? html`<span class="delta">= ${t("o'zgarmagan")}</span>` : '';
  if (!prev) return '';                                  // taqqoslash uchun oldingi davr ma'lumoti yo'q
  const pct = Math.round(((now - prev) / prev) * 100), good = (pct > 0) === higherIsBetter;
  return html`<span class="delta ${good ? 'ok' : 'bad'}">${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%</span>`;
};

/** Daraja kartasi: hozirgi daraja, keyingisigacha foiz va nima yetishmayotgani. */
export const levelCard = (lv, drill = true) => {
  const need = lv.needs, have = lv.have;
  const line = (ok, text) => html`<li class="${ok ? 'ok' : ''}">${icon(ok ? 'check' : 'clock', 15)}<span>${text}</span></li>`;
  return html`<div class="card level-card ${drill ? 'drill' : ''}" data-reveal ${drill ? raw('data-drawer="level" role="button" tabindex="0"') : ''}><div class="level-top">${ring(lv.pct, `${lv.pct}%`, 84)}<div><small>${t('Sizning darajangiz')}</small><div class="level-now">${levelBadge(lv.level)}</div>
      ${lv.next ? html`<small>${t('Keyingi daraja')}: <b>${t(LEVELS[lv.next])}</b></small>` : html`<small>${t('Eng yuqori darajadasiz')}</small>`}</div></div>
    ${need ? html`<ul class="level-req">${line(have.completed >= need.completed, `${have.completed}/${need.completed} ${t('ish')}`)}
      ${need.rating ? line((have.rating || 0) >= need.rating, `${t('Reyting')}: ${have.rating ?? '—'} / ${need.rating}`) : ''}${need.reviews ? line(have.reviews >= need.reviews, `${have.reviews}/${need.reviews} ${t('sharh')}`) : ''}</ul>` : ''}</div>`;
};

/** Baholar taqsimoti: 5 dan 1 gacha nechta baho. */
export const ratingDist = (dist, drill = true) => {
  const total = Object.values(dist).reduce((a, b) => a + b, 0);
  return html`<ul class="dist">${[5, 4, 3, 2, 1].map((n) => html`<li ${drill ? raw(`data-drawer="rating" data-arg="${n}" role="button" tabindex="0"`) : ''}><span class="stars">${stars(n).slice(0, n)}</span><span class="fbar"><i style="width:${total ? Math.round((dist[n] / total) * 100) : 0}%"></i></span><b>${dist[n]}</b></li>`)}</ul>`;
};

const shortMoney = (n) => (n >= 1e6 ? t('{n} mln', { n: (n / 1e6).toFixed(1) }) : n >= 1000 ? t('{n} ming', { n: Math.round(n / 1000) }) : String(n));
/** Oxirgi oylar bo'yicha ustunli diagramma (bitta rang). Faqat eng katta va joriy oy yozuvli, qolganlari jadvalda va ustiga borganda. */
export function monthlyChart(title, monthly, drawer = '') {
  const max = Math.max(1, ...monthly.map((m) => m.total));
  const label = (m) => `${m.month.slice(5)}.${m.month.slice(0, 4)}`;
  return html`<div class="card" data-reveal><h3>${title}</h3><div class="chart" aria-hidden="true">${monthly.map((m, i) => html`<div class="col" title="${label(m)}: ${money(m.total)}" ${drawer ? raw(`data-drawer="${drawer}" data-arg="${m.month}" role="button" tabindex="0"`) : ''}>
      <span>${m.total && (m.total === max || i === monthly.length - 1) ? shortMoney(m.total) : ''}</span><i class="${m.total ? '' : 'zero'}" style="height:${Math.round((m.total / max) * 100)}%"></i><small>${m.month.slice(5)}</small></div>`)}</div>
    <table class="sr-only"><caption>${title}</caption><tbody>${monthly.map((m) => html`<tr><th scope="row">${label(m)}</th><td>${money(m.total)}</td></tr>`)}</tbody></table></div>`;
}

/** Yuklanayotgan sahifa uchun skelet. */
export const skeleton = () => html`<div class="skel-page" aria-busy="true" aria-label="${t('Yuklanmoqda...')}"><div class="skel skel-banner"></div><div class="skel-row"><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div></div><div class="skel skel-block"></div></div>`;

/** [data-tilt]: sichqoncha ustiga kelganda 3D og'ish va yorug'lik dog'i. Faqat aniq ko'rsatkich (sichqoncha) va harakat cheklanmagan bo'lsa. */
export function tiltEffects(root = document) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || reduced()) return;
  root.querySelectorAll('[data-tilt]').forEach((el) => {
    if (el.dataset.tiltOn) return;
    el.dataset.tiltOn = '1';
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, k = +(el.dataset.tilt || 6);
      el.style.setProperty('--ry', `${(x - 0.5) * 2 * k}deg`); el.style.setProperty('--rx', `${(0.5 - y) * 2 * k}deg`);
      el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`);
      el.classList.add('tilting');
    });
    el.addEventListener('pointerleave', () => { el.classList.remove('tilting'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); });
  });
}
