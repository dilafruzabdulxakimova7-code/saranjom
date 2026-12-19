// Kichik interaktiv xarita (kutubxonasiz): Web Mercator, ixtiyoriy OpenStreetMap plitkalari, HTML belgilar.
// Plitkalar yuklanmasa (internet yo'q yoki administrator o'chirgan) sxematik to'r va tuman nomlari qoladi.
import { esc, t } from './core.js';

const TILE = 256, MIN_Z = 9, MAX_Z = 18;
export const CITY = [41.3111, 69.2797];

const worldSize = (z) => TILE * 2 ** z;
const project = (lat, lng, z) => {
  const s = worldSize(z), sin = Math.sin((lat * Math.PI) / 180);
  return [((lng + 180) / 360) * s, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s];
};
const unproject = (x, y, z) => {
  const s = worldSize(z), n = Math.PI - (2 * Math.PI * y) / s;
  return [(180 / Math.PI) * Math.atan(Math.sinh(n)), (x / s) * 360 - 180];
};

/**
 * el — bo'sh konteyner. Belgi: {id, lat, lng, kind, label, text, onClick}.
 * opts: {center, zoom, tiles, labels: [{lat, lng, text}], onPick(lat, lng)}
 */
export function createMap(el, opts = {}) {
  let center = opts.center || CITY, zoom = opts.zoom || 12, markers = [], line = [], dead = false;
  el.classList.add('map');
  el.tabIndex = 0;
  el.setAttribute('role', 'application');
  el.setAttribute('aria-label', opts.label || t('Xarita'));
  el.innerHTML = `<div class="map-tiles" aria-hidden="true"></div><svg class="map-line" aria-hidden="true"><polyline></polyline></svg>
    <div class="map-labels" aria-hidden="true"></div><div class="map-marks"></div>
    <div class="map-ctl"><button type="button" data-z="1" aria-label="${esc(t('Yaqinlashtirish'))}">+</button><button type="button" data-z="-1" aria-label="${esc(t('Uzoqlashtirish'))}">−</button></div>
    ${opts.tiles ? '<a class="map-attr" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>' : ''}`;
  const tileBox = el.querySelector('.map-tiles'), svg = el.querySelector('.map-line'), poly = svg.firstElementChild;
  const labelBox = el.querySelector('.map-labels'), markBox = el.querySelector('.map-marks');
  const tileImgs = new Map();

  const size = () => [el.clientWidth || 320, el.clientHeight || 280];
  const origin = () => { const [w, h] = size(), [cx, cy] = project(center[0], center[1], zoom); return [cx - w / 2, cy - h / 2]; };
  const toScreen = (lat, lng) => { const [ox, oy] = origin(), [x, y] = project(lat, lng, zoom); return [x - ox, y - oy]; };
  const fromScreen = (sx, sy) => { const [ox, oy] = origin(); return unproject(ox + sx, oy + sy, zoom); };

  function paintTiles() {
    const [w, h] = size(), [ox, oy] = origin(), want = new Set();
    if (opts.tiles) {
      const n = 2 ** zoom;
      for (let x = Math.floor(ox / TILE); x <= Math.floor((ox + w) / TILE); x++) {
        for (let y = Math.floor(oy / TILE); y <= Math.floor((oy + h) / TILE); y++) {
          if (y < 0 || y >= n) continue;
          const key = `${zoom}/${((x % n) + n) % n}/${y}`;
          want.add(key);
          let img = tileImgs.get(key);
          if (!img) {
            img = new Image();
            img.alt = '';
            img.draggable = false;
            img.referrerPolicy = 'origin';                      // OSM qoidasi: manba sayt ko'rsatiladi (to'liq manzil emas)
            img.addEventListener('error', () => { img.dataset.failed = '1'; img.remove(); });
            img.src = `https://tile.openstreetmap.org/${key}.png`;
            tileImgs.set(key, img);
          }
          img.style.transform = `translate(${Math.round(x * TILE - ox)}px, ${Math.round(y * TILE - oy)}px)`;
          if (!img.isConnected && !img.dataset.failed) tileBox.append(img);      // yuklanmagan rasm qayta qo'yilmaydi
        }
      }
    }
    for (const [key, img] of tileImgs) if (!want.has(key)) { img.remove(); tileImgs.delete(key); }
    el.style.setProperty('--grid-x', `${-ox % 64}px`);
    el.style.setProperty('--grid-y', `${-oy % 64}px`);
  }

  function place(node, lat, lng) {
    const [x, y] = toScreen(lat, lng);
    node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  function render() {
    if (dead) return;
    paintTiles();
    for (const m of markers) place(m.node, m.lat, m.lng);
    [...labelBox.children].forEach((node, i) => place(node, opts.labels[i].lat, opts.labels[i].lng));
    labelBox.hidden = zoom < 11;
    poly.setAttribute('points', line.map(([lat, lng]) => toScreen(lat, lng).map(Math.round).join(',')).join(' '));
  }

  labelBox.innerHTML = (opts.labels || []).map((l) => `<span class="map-label"><i>${esc(l.text)}</i></span>`).join('');

  function setMarkers(list) {
    const old = new Map(markers.map((m) => [m.id, m]));
    markers = list.map((m) => {
      const prev = old.get(m.id);
      old.delete(m.id);
      const node = prev?.node || document.createElement(m.onClick ? 'button' : 'div');
      if (m.onClick) { node.type = 'button'; node.onclick = m.onClick; }
      node.className = `map-mark ${m.kind || ''}`;
      node.title = m.label || '';
      node.setAttribute('aria-label', m.label || '');
      node.innerHTML = `<span class="map-pin">${esc(m.text || '')}</span>`;
      if (!node.isConnected) markBox.append(node);
      return { ...m, node };
    });
    for (const m of old.values()) m.node.remove();
    render();
  }

  const setLine = (points) => { line = points; render(); };
  function setView(c, z) { center = c; if (z) zoom = Math.max(MIN_Z, Math.min(MAX_Z, z)); render(); }

  /** Berilgan nuqtalarning hammasi ko'rinadigan eng yaqin masshtab. */
  function fit(points, maxZoom = 16) {
    if (!points.length) return;
    const lats = points.map((p) => p[0]), lngs = points.map((p) => p[1]);
    const mid = [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2];
    const [w, h] = size();
    let z = maxZoom;
    for (; z > MIN_Z; z--) {
      const [x1, y1] = project(Math.max(...lats), Math.min(...lngs), z), [x2, y2] = project(Math.min(...lats), Math.max(...lngs), z);
      if (x2 - x1 <= w - 90 && y2 - y1 <= h - 90) break;
    }
    setView(mid, z);
  }

  function zoomAt(step, sx, sy) {
    const next = Math.max(MIN_Z, Math.min(MAX_Z, zoom + step));
    if (next === zoom) return;
    const [w, h] = size(), at = fromScreen(sx ?? w / 2, sy ?? h / 2);
    zoom = next;
    const [ax, ay] = project(at[0], at[1], zoom);
    center = unproject(ax - (sx ?? w / 2) + w / 2, ay - (sy ?? h / 2) + h / 2, zoom);
    render();
  }
  function pan(dx, dy) {
    const [cx, cy] = project(center[0], center[1], zoom);
    center = unproject(cx - dx, cy - dy, zoom);
    render();
  }

  const fingers = new Map();
  let moved = 0, spread = 0;
  const local = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    el.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, local(e));
    if (fingers.size === 1) moved = 0;
    spread = 0;
  });
  el.addEventListener('pointermove', (e) => {
    const prev = fingers.get(e.pointerId);
    if (!prev) return;
    const now = local(e);
    fingers.set(e.pointerId, now);
    if (fingers.size === 1) {
      moved += Math.abs(now[0] - prev[0]) + Math.abs(now[1] - prev[1]);
      pan(now[0] - prev[0], now[1] - prev[1]);
    } else if (fingers.size === 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      moved = 99;
      if (!spread) spread = d;
      else if (d / spread > 1.35 || d / spread < 0.74) { zoomAt(d > spread ? 1 : -1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); spread = d; }
    }
  });
  const lift = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    spread = 0;
    if (e.type === 'pointerup' && moved < 6 && opts.onPick) opts.onPick(...fromScreen(...local(e)));
  };
  el.addEventListener('pointerup', lift);
  el.addEventListener('pointercancel', lift);
  el.addEventListener('dblclick', (e) => { if (!e.target.closest('button, a') && !opts.onPick) zoomAt(1, ...local(e)); });
  el.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1 : -1, ...local(e)); } }, { passive: false });
  el.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (move) { e.preventDefault(); pan(...move); }
    else if (e.key === '+' || e.key === '=') zoomAt(1);
    else if (e.key === '-') zoomAt(-1);
    else if (e.key === 'Enter' && opts.onPick && e.target === el) opts.onPick(...center);      // klaviaturada: markazni tanlash
  });
  el.querySelector('.map-ctl').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) zoomAt(+b.dataset.z); });

  const observer = new ResizeObserver(() => { if (el.isConnected) render(); else destroy(); });
  observer.observe(el);
  function destroy() { dead = true; observer.disconnect(); }

  render();
  return { setMarkers, setLine, setView, fit, destroy, render, get zoom() { return zoom; } };
}
