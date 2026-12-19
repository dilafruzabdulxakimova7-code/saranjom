// Batafsil paneli (drawer): hisobot kartasi, diagramma ustuni, jadval qatori bosilganda yon tomondan chiqadi (telefonda pastdan varaq).
// Ichidan yana bosilsa ketma-ket ochiladi, "Orqaga" bilan qaytiladi. Fokus panel ichida qoladi (orqa qism inert), Esc yopadi.
import { html, icon, t } from './core.js';

let el = null, stack = [], opener = null, token = 0;
const OUTSIDE = '#header, #side, #main, #tabs';
export const drawerOpen = () => !!el;

const shell = () => {
  const wrap = document.createElement('div');
  wrap.id = 'drawer';
  wrap.className = 'drawer-wrap';
  wrap.innerHTML = html`<aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-title">
    <div class="dr-grip" aria-hidden="true"></div>
    <header class="dr-head"><button type="button" class="icon-btn dr-back" data-act="drawer-back" aria-label="${t('Orqaga')}" hidden>${icon('back')}</button><span class="ic-bub dr-ic"></span>
      <div class="grow"><h3 id="dr-title"></h3><small class="dr-sub"></small></div><button type="button" class="icon-btn" data-act="drawer-close" aria-label="${t('Yopish')}">${icon('x')}</button></header>
    <div class="dr-body" tabindex="-1"></div></aside>`.s;
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeDrawer(); });
  return wrap;
};
const skeleton = () => html`<div class="dr-skel"><div class="skel" style="height:64px"></div><div class="skel" style="height:64px"></div><div class="skel" style="height:140px"></div></div>`.s;

async function show(loader) {
  const mine = ++token;
  const body = el.querySelector('.dr-body');
  body.innerHTML = skeleton();
  el.querySelector('.dr-back').hidden = stack.length < 2;
  try {
    const d = await loader();
    if (mine !== token || !el) return;
    el.querySelector('.dr-ic').innerHTML = icon(d.ic || 'list', 20).s;
    el.querySelector('#dr-title').textContent = d.title;
    el.querySelector('.dr-sub').textContent = d.subtitle || '';
    body.innerHTML = d.html.s;
    body.scrollTop = 0;
    d.mount?.(body);
  } catch (e) {
    if (mine !== token || !el) return;
    el.querySelector('#dr-title').textContent = t('Xatolik yuz berdi');
    body.innerHTML = html`<p class="muted">${e?.message || ''}</p><button class="btn" data-act="drawer-retry">${t('Qayta urinish')}</button>`.s;
  }
}

/** loader: async () => ({ title, subtitle, ic, html, mount }). */
export function openDrawer(loader) {
  if (!el) {
    opener = document.activeElement;
    el = shell();
    document.body.appendChild(el);
    document.body.classList.add('no-scroll');
    document.querySelectorAll(OUTSIDE).forEach((n) => { n.inert = true; });
    stack = [];
    requestAnimationFrame(() => el?.classList.add('in'));
  }
  stack.push(loader);
  show(loader);
  el.querySelector('.dr-head .icon-btn:not([hidden])')?.focus();
}
export function drawerBack() { if (stack.length > 1) { stack.pop(); show(stack[stack.length - 1]); } }
export function drawerRetry() { if (stack.length) show(stack[stack.length - 1]); }
export function closeDrawer(restore = true) {
  if (!el) return;
  const gone = el;
  el = null; stack = []; token++;
  gone.classList.remove('in');
  setTimeout(() => gone.remove(), 260);
  document.body.classList.remove('no-scroll');
  document.querySelectorAll(OUTSIDE).forEach((n) => { n.inert = false; });
  if (restore && opener?.isConnected) opener.focus();
}
