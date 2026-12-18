// Buyruqlar paneli (Ctrl+K yoki /): sahifalarga o'tish, amallar va (administrator uchun) foydalanuvchi qidirish. Klaviatura bilan to'liq boshqariladi.
import { act } from './bus.js';
import { debounce, get, go, html, icon, state, t } from './core.js';

let open = null;

const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

export function openPalette(build) {
  if (open) return closePalette();
  const prev = document.activeElement;
  const wrap = document.createElement('div');
  wrap.id = 'palette';
  wrap.className = 'pal-wrap';
  wrap.innerHTML = html`<div class="pal" role="dialog" aria-modal="true" aria-label="${t('Qidirish va buyruqlar')}"><div class="pal-input">${icon('search', 20)}<input type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="${t('Sahifa yoki buyruq qidiring...')}" aria-label="${t('Qidirish va buyruqlar')}"><kbd>Esc</kbd></div>
    <ul id="pal-list" role="listbox" aria-label="${t('Natijalar')}"></ul><div class="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> ${t('tanlash')}</span><span><kbd>↵</kbd> ${t('ochish')}</span><span><kbd>Esc</kbd> ${t('yopish')}</span></div></div>`.s;
  document.body.appendChild(wrap);
  document.body.classList.add('no-scroll');
  const input = wrap.querySelector('input'), list = wrap.querySelector('#pal-list');
  const base = build();
  let shown = [], at = 0, remote = [], seq = 0;

  const paint = () => {
    const q = norm(input.value.trim());
    const local = base.filter((x) => !q || norm(`${x.label} ${x.keys || ''}`).includes(q))
      .sort((a, b) => (norm(b.label).startsWith(q) ? 1 : 0) - (norm(a.label).startsWith(q) ? 1 : 0));
    const digits = /^№?\s*(\d{1,7})$/.exec(input.value.trim());
    const jump = digits && state.user ? [{ ic: 'list', label: `${t('Buyurtma')} №${digits[1]}`, hint: t('Ochish'), run: () => go({ customer: `/customer/bookings/${digits[1]}`, cleaner: `/cleaner/jobs/${digits[1]}`, admin: `/admin/bookings/${digits[1]}` }[state.user.role]) }] : [];
    shown = [...jump, ...local, ...remote].slice(0, 12);
    at = Math.min(at, Math.max(0, shown.length - 1));
    list.innerHTML = shown.length ? shown.map((x, i) => html`<li id="pal-${i}" role="option" aria-selected="${i === at}" class="${i === at ? 'on' : ''}" data-i="${i}"><span class="pal-ic">${icon(x.ic, 18)}</span><span class="grow">${x.label}${x.hint ? html`<small>${x.hint}</small>` : ''}</span></li>`).join('').toString()
      : html`<li class="pal-none" role="presentation">${t('Hech narsa topilmadi')}</li>`.s;
    input.setAttribute('aria-activedescendant', shown.length ? `pal-${at}` : '');
    list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  const search = debounce(async () => {
    const q = input.value.trim(), mine = ++seq;
    if (state.user?.role !== 'admin' || q.length < 2 || /^№?\d+$/.test(q)) { remote = []; return paint(); }
    try {
      const r = await get(`/api/admin/users?limit=5&q=${encodeURIComponent(q)}`);
      if (mine !== seq) return;
      remote = r.items.map((u) => ({ ic: 'user', label: u.full_name, hint: `${u.email} · ${t({ customer: 'Mijoz', cleaner: 'Tozalovchi', admin: 'Administrator' }[u.role])}`, run: () => go(`/admin/users?q=${encodeURIComponent(u.email)}`) }));
      paint();
    } catch { remote = []; }
  }, 250);
  const run = (i) => { const item = shown[i]; if (!item) return; closePalette(false); item.run(); };
  input.addEventListener('input', () => { at = 0; paint(); search(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); at = (at + 1) % Math.max(1, shown.length); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); at = (at - 1 + shown.length) % Math.max(1, shown.length); paint(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(at); }
    else if (e.key === 'Escape') { e.stopPropagation(); closePalette(); }
    else if (e.key === 'Tab') e.preventDefault();                     // fokus panel ichida qoladi
  });
  list.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) run(+li.dataset.i); });
  list.addEventListener('mousemove', (e) => { const li = e.target.closest('li[data-i]'); if (li && +li.dataset.i !== at) { at = +li.dataset.i; paint(); } });
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closePalette(); });
  open = { wrap, prev };
  paint();
  input.focus();
}

export function closePalette(restore = true) {
  if (!open) return;
  open.wrap.remove();
  document.body.classList.remove('no-scroll');
  if (restore && open.prev?.focus) open.prev.focus();
  open = null;
}
export const paletteOpen = () => !!open;
