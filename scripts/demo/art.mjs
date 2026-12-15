// Draws the pictures attached to demo orders. They are plainly illustrations and say so on the
// image: nobody can take them for a photo of a real customer's home or a real identity paper.
import sharp from 'sharp';

const W = 1200;
const H = 900;

/** Same text in, same "random" numbers out, so a second run draws the same picture. */
function random(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;

const ROOMS = [
  {
    name: 'Oshxona',
    draw: (accent) =>
      rect(90, 470, 1020, 240, accent, 'rx="14"') + rect(90, 450, 1020, 30, '#4b4a45') +
      [0, 1, 2, 3].map((i) => rect(120 + i * 250, 510, 220, 170, '#ffffff22', 'rx="8"') + rect(200 + i * 250, 530, 60, 10, '#ffffffaa', 'rx="5"')).join('') +
      rect(140, 130, 380, 190, accent, 'rx="10"') + rect(150, 140, 175, 170, '#ffffff33') + rect(335, 140, 175, 170, '#ffffff33') +
      rect(700, 420, 190, 34, '#9aa3a8', 'rx="10"') + rect(770, 330, 20, 95, '#9aa3a8', 'rx="9"') + rect(770, 330, 90, 20, '#9aa3a8', 'rx="9"'),
  },
  {
    name: 'Hammom',
    draw: (accent) =>
      Array.from({ length: 8 }, (_, i) => rect(i * 150, 0, 3, 660, '#00000010')).join('') +
      Array.from({ length: 5 }, (_, i) => rect(0, i * 150, W, 3, '#00000010')).join('') +
      rect(420, 120, 360, 250, '#cfe3ea', 'rx="180" stroke="#8d9aa0" stroke-width="12"') +
      `<ellipse cx="600" cy="500" rx="230" ry="70" fill="#f7f7f4" stroke="#8d9aa0" stroke-width="8"/>` +
      rect(560, 540, 80, 190, '#e9e9e4') + rect(590, 400, 20, 60, '#9aa3a8', 'rx="9"') +
      rect(900, 300, 170, 14, '#9aa3a8') + rect(930, 310, 110, 260, accent, 'rx="12"'),
  },
  {
    name: 'Mehmonxona',
    draw: (accent) =>
      rect(760, 90, 320, 300, '#d8ebf5', 'rx="8" stroke="#8a7a68" stroke-width="16"') + rect(912, 90, 16, 300, '#8a7a68') +
      rect(130, 440, 620, 190, accent, 'rx="36"') + rect(100, 540, 680, 140, accent, 'rx="30"') +
      rect(170, 480, 250, 110, '#ffffff33', 'rx="22"') + rect(450, 480, 250, 110, '#ffffff33', 'rx="22"') +
      rect(130, 680, 30, 50, '#5b4a3a') + rect(720, 680, 30, 50, '#5b4a3a') +
      rect(930, 560, 110, 150, '#b96f4a', 'rx="14"') + `<circle cx="985" cy="500" r="90" fill="#4f8a5b"/>`,
  },
  {
    name: 'Yotoqxona',
    draw: (accent) =>
      rect(200, 300, 800, 200, '#8a6f58', 'rx="20"') + rect(170, 470, 860, 220, '#f4f1ea', 'rx="26"') +
      rect(170, 560, 860, 130, accent, 'rx="26"') + rect(260, 420, 260, 110, '#ffffff', 'rx="30"') + rect(680, 420, 260, 110, '#ffffff', 'rx="30"') +
      rect(60, 560, 90, 150, '#8a6f58', 'rx="10"') + rect(98, 480, 14, 80, '#5b4a3a') + `<path d="M55 480h100l-20-60h-60z" fill="#f2d58a"/>`,
  },
];

const ACCENTS = ['#2f6f62', '#31597a', '#8a4f63', '#a06a2c', '#5b5f97', '#3f7d86', '#7a5c3e', '#566b3c'];
const WALLS = ['#eee7da', '#e3ebe6', '#e8e4ee', '#f0e6df', '#e2e9f0'];

function dirt(next) {
  const spot = () => {
    const [x, y] = [next() * 1100 + 50, next() * 600 + 180];
    return `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(next() * 40 + 12).toFixed(0)}" ry="${(next() * 22 + 8).toFixed(0)}" fill="#6b4f2a" opacity="${(next() * 0.25 + 0.2).toFixed(2)}"/>`;
  };
  const litter = () => {
    const [x, y] = [next() * 1100 + 50, next() * 130 + 720];
    const fill = ['#b0563f', '#4a78a8', '#d8c25a', '#ffffff', '#6f8f4f'][Math.floor(next() * 5)];
    return rect(x.toFixed(0), y.toFixed(0), (next() * 60 + 30).toFixed(0), (next() * 26 + 14).toFixed(0), fill, `rx="5" transform="rotate(${(next() * 90 - 45).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"`);
  };
  return Array.from({ length: 16 }, spot).join('') + Array.from({ length: 14 }, litter).join('') + rect(0, 0, W, H, '#8d7b5c', 'opacity="0.14"');
}

const sparkle = (next) =>
  Array.from({ length: 7 }, () => {
    const [x, y, s] = [next() * 1050 + 75, next() * 560 + 100, next() * 20 + 16];
    return `<path d="M${x} ${y - s}L${x + s / 4} ${y - s / 4}L${x + s} ${y}L${x + s / 4} ${y + s / 4}L${x} ${y + s}L${x - s / 4} ${y + s / 4}L${x - s} ${y}L${x - s / 4} ${y - s / 4}Z" fill="#ffffff" stroke="#e0b93a" stroke-width="3"/>`;
  }).join('');

const label = (x, y, width, height, fill, text, size) =>
  rect(x, y, width, height, fill, 'rx="14"') +
  `<text x="${x + 24}" y="${y + height / 2 + size / 3}" font-family="Arial, sans-serif" font-size="${size}" font-weight="700" fill="#ffffff">${escape(text)}</text>`;

const webp = (body) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${body}</svg>`)).webp({ quality: 80 }).toBuffer();

/** `before` is the same room as `after`, with dirt and clutter on it. */
export function roomPhoto(orderKey, kind) {
  // The room itself depends only on the order, so both pictures show the same place.
  const next = random(orderKey);
  // By the number in the key, so neighbouring orders show different rooms.
  const room = ROOMS[Number(orderKey.replace(/\D/g, '')) % ROOMS.length];
  const accent = ACCENTS[Math.floor(next() * ACCENTS.length)];
  const wall = WALLS[Math.floor(next() * WALLS.length)];
  const mirrored = next() < 0.5;
  const scene =
    rect(0, 0, W, H, wall) + rect(0, 710, W, 190, '#c9b79a') + rect(0, 710, W, 10, '#00000018') +
    `<g${mirrored ? ` transform="translate(${W} 0) scale(-1 1)"` : ''}>${room.draw(accent)}</g>`;
  const state = random(`${orderKey}:${kind}`);
  const before = kind === 'before';
  return webp(
    scene + (before ? dirt(state) : sparkle(state)) +
      label(30, 30, 560, 80, before ? '#8a3b2e' : '#1f6b4f', `${room.name} · ${before ? 'OLDIN' : 'KEYIN'}`, 44) +
      label(30, H - 84, 640, 56, '#1f2937', `NAMUNA RASM · demo · ${orderKey}`, 28),
  );
}

/** A stand-in for an uploaded identity paper or certificate. */
export function documentImage(ownerName, title) {
  return webp(
    rect(0, 0, W, H, '#dfe5ea') + rect(90, 90, 1020, 720, '#ffffff', 'rx="30" stroke="#94a3b8" stroke-width="6"') +
      rect(150, 230, 260, 320, '#e2e8f0', 'rx="18"') + `<circle cx="280" cy="340" r="65" fill="#94a3b8"/><path d="M165 540c0-90 50-130 115-130s115 40 115 130z" fill="#94a3b8"/>` +
      [0, 1, 2, 3].map((i) => rect(470, 320 + i * 62, 560 - i * 70, 22, '#cbd5e1', 'rx="11"')).join('') +
      `<g font-family="Arial, sans-serif" font-weight="700" fill="#0f172a"><text x="150" y="180" font-size="46">${escape(title)}</text><text x="470" y="270" font-size="36">${escape(ownerName)}</text></g>` +
      label(150, 620, 900, 120, '#b91c1c', 'DEMO HUJJAT — HAQIQIY EMAS', 52),
  );
}
