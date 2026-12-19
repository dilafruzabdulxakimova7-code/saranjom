// Admin tahlili: ko'rsatkichlar, trend, talab xaritasi, voronka, reyting. Hammasi serverdan (/api/admin/analytics).
import { fmtNum, get, html, icon, lang, loc, money, raw, stars, t } from './core.js';
import { delta, levelBadge } from './ui.js';
import { banner } from './views-shared.js';

const DAYS = { uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };
const compact = (n) => (n >= 1e6 ? t('{n} mln', { n: (n / 1e6).toFixed(1).replace(/\.0$/, '') }) : n >= 1e3 ? t('{n} ming', { n: Math.round(n / 1e3) }) : String(n));
const shortDay = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

/** 31 kundan uzun davrda diagramma o'qilishi uchun haftalar bo'yicha jamlanadi. */
export const bucket = (trend) => {
  if (trend.length <= 31) return trend;
  const out = [];
  for (let i = 0; i < trend.length; i += 7) { const part = trend.slice(i, i + 7); out.push({ day: part[0].day, jobs: part.reduce((s, d) => s + d.jobs, 0), revenue: part.reduce((s, d) => s + d.revenue, 0) }); }
  return out;
};

const kpi = (icName, label, value, d, arg) => html`<button type="button" class="kpi2 drill" data-reveal data-drawer="akpi" data-arg="${arg}"><div class="kpi2-top"><span class="ic-bub sm">${icon(icName, 18)}</span>${d}</div><b>${value}</b><span>${label}</span></button>`;

// ---------- SVG diagrammalar ----------
const W = 600, H = 170, PAD = { l: 38, r: 8, t: 10, b: 22 };
const niceMax = (v) => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return Math.ceil(v / p) * p; };
function frame(max, n, label, body, fmt) {
  const ticks = [0, 0.5, 1].map((k) => k * max);
  return html`<svg class="chart2" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><title>${label}</title>
    ${ticks.map((v) => { const y = PAD.t + (1 - v / max) * (H - PAD.t - PAD.b); return html`<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${y}" y2="${y}" class="grid"></line><text x="${PAD.l - 6}" y="${y + 3}" text-anchor="end">${fmt(v)}</text>`; })}${body}</svg>`;
}
const xAt = (i, n) => PAD.l + ((W - PAD.l - PAD.r) * (i + 0.5)) / n;
const xLabels = (days) => { const step = Math.ceil(days.length / 7); return days.map((d, i) => (i % step === 0 || i === days.length - 1) && html`<text x="${xAt(i, days.length)}" y="${H - 6}" text-anchor="middle">${shortDay(d.day)}</text>`); };

export function revenueChart(trend) {
  const isDaily = trend.length <= 31;
  const max = niceMax(Math.max(...trend.map((d) => d.revenue))), n = trend.length, bw = Math.max(2, ((W - PAD.l - PAD.r) / n) * 0.62);
  const bars = trend.map((d, i) => { const h = (d.revenue / max) * (H - PAD.t - PAD.b); return html`<rect class="bar ${isDaily ? 'drill-svg' : ''}" ${isDaily ? raw(`data-drawer="day" data-arg="${d.day}" role="button" tabindex="0"`) : ''} x="${xAt(i, n) - bw / 2}" y="${H - PAD.b - h}" width="${bw}" height="${h}" rx="2"><title>${shortDay(d.day)}: ${money(d.revenue)}</title></rect>`; });
  return frame(max, n, t('Kunlik daromad'), html`${bars}${xLabels(trend)}`, compact);
}
function jobsChart(trend) {
  const max = niceMax(Math.max(...trend.map((d) => d.jobs))), n = trend.length;
  const pts = trend.map((d, i) => [xAt(i, n), PAD.t + (1 - d.jobs / max) * (H - PAD.t - PAD.b), d]);
  const line = pts.map(([x, y]) => `${x},${y}`).join(' '), base = H - PAD.b;
  return frame(max, n, t('Kunlik buyurtmalar'), html`<polygon class="area" points="${pts[0][0]},${base} ${line} ${pts[n - 1][0]},${base}"></polygon><polyline class="line" points="${line}"></polyline>
    ${pts.map(([x, y, d]) => html`<circle class="pt" cx="${x}" cy="${y}" r="${n > 40 ? 2 : 3.5}"><title>${shortDay(d.day)}: ${d.jobs}</title></circle>`)}${xLabels(trend)}`, (v) => String(Math.round(v)));
}
const dataTable = (trend, caption) => html`<table class="sr-only"><caption>${caption}</caption><thead><tr><th>${t('Sana')}</th><th>${t('Buyurtmalar')}</th><th>${t('Daromad')}</th></tr></thead><tbody>${trend.map((d) => html`<tr><td>${d.day}</td><td>${d.jobs}</td><td>${d.revenue}</td></tr>`)}</tbody></table>`;

const heat = (v, max) => (!v ? 0 : Math.min(4, Math.max(1, Math.ceil((v / max) * 4))));
const heatmap = (h) => html`<div class="heat-wrap"><table class="heat"><caption class="sr-only">${t('Talab xaritasi: hafta kuni va soat bo\'yicha buyurtmalar')}</caption>
  <thead><tr><td></td>${h.hours.map((x) => html`<th scope="col">${x}</th>`)}</tr></thead>
  <tbody>${h.cells.map((row, d) => html`<tr><th scope="row">${DAYS[lang][d]}</th>${row.map((v, i) => html`<td class="h${heat(v, h.max)}" title="${DAYS[lang][d]} ${h.hours[i]}:00 — ${v}" ${v ? raw(`data-drawer="slot" data-arg="${d}:${h.hours[i]}" role="button" tabindex="0"`) : ''}>${v || ''}</td>`)}</tr>`)}</tbody></table></div>
  <div class="heat-legend"><span>${t('Kam')}</span>${[0, 1, 2, 3, 4].map((k) => html`<i class="h${k}"></i>`)}<span>${t("Ko'p")}</span></div>`;

const funnel = (f) => { const rows = [[t('Rejalashtirilgan ishlar'), f.jobs, 'jobs'], [t('Tozalovchi topildi'), f.staffed, 'staffed'], [t('Bajarildi'), f.completed, 'completed'], [t('Baholandi'), f.reviewed, 'reviewed']];
  return html`<ul class="funnel">${rows.map(([label, n, kind], i) => html`<li data-drawer="funnel" data-arg="${kind}" role="button" tabindex="0"><div class="row between"><span>${label}</span><b>${fmtNum(n)}${f.jobs && i ? html` <small class="inl">${Math.round((n / f.jobs) * 100)}%</small>` : ''}</b></div><span class="fbar"><i style="width:${f.jobs ? Math.round((n / f.jobs) * 100) : 0}%"></i></span></li>`)}</ul>`; };

const bars = (items) => { const max = Math.max(1, ...items.map((x) => x.count)); return items.length ? html`<ul class="funnel">${items.map((x) => html`<li><div class="row between"><span>${loc(x)}</span><b>${x.count}</b></div><span class="fbar"><i style="width:${Math.round((x.count / max) * 100)}%"></i></span></li>`)}</ul>` : html`<p class="muted">${t('Ma\'lumot yo\'q')}</p>`; };

async function analytics({ query }) {
  const days = [7, 30, 90].includes(+query.get('d')) ? +query.get('d') : 30;
  const r = await get(`/api/admin/analytics?days=${days}`);
  const k = r.kpis;
  return {
    title: t('Tahlil'),
    html: html`${banner('admin', t('Tahlil'), `${r.period.start} — ${r.period.end}`)}
    <div class="tabs">${[7, 30, 90].map((d) => html`<a href="#/admin/analytics?d=${d}" class="${d === days ? 'on' : ''}">${t('{n} kun', { n: d })}</a>`)}</div>
    <p class="muted">${t('Oldingi {n} kunga nisbatan. Davr ishning rejalashtirilgan sanasi bo\'yicha olinadi.', { n: days })}</p>
    <div class="grid kpis2">
      ${kpi('cash', t('Daromad (aylanma)'), money(k.revenue.value), delta(k.revenue.value, k.revenue.prev), 'revenue')}
      ${kpi('check', t('Bajarilgan buyurtmalar'), fmtNum(k.completed.value), delta(k.completed.value, k.completed.prev), 'completed')}
      ${kpi('list', t('Rejalashtirilgan ishlar'), fmtNum(k.jobs.value), delta(k.jobs.value, k.jobs.prev), 'jobs')}
      ${kpi('tag', t("O'rtacha buyurtma"), money(k.avg_order.value), delta(k.avg_order.value, k.avg_order.prev), 'avg_order')}
      ${kpi('flag', t('Bekor qilinganlar'), `${k.cancel_rate.value}%`, delta(k.cancel_rate.value, k.cancel_rate.prev, false), 'cancel_rate')}
      ${kpi('star', t("O'rtacha baho"), k.rating.value ? `${k.rating.value} ★` : '—', k.rating.value && k.rating.prev ? delta(k.rating.value, k.rating.prev) : '', 'rating')}
    </div>
    <div class="grid two-col">
      <div class="card" data-reveal><h3>${days > 31 ? t('Haftalik daromad') : t('Kunlik daromad')}</h3>${revenueChart(bucket(r.trend))}${dataTable(r.trend, t('Kunlik ko\'rsatkichlar'))}</div>
      <div class="card" data-reveal><h3>${days > 31 ? t('Haftalik buyurtmalar') : t('Kunlik buyurtmalar')}</h3>${jobsChart(bucket(r.trend))}</div>
    </div>
    <div class="card" data-reveal><h3>${t('Talab xaritasi')}</h3><p class="muted">${t("Qaysi kun va soatda ko'proq buyurtma bor — tozalovchilarni shunga qarab rejalashtiring")}</p>${heatmap(r.heatmap)}</div>
    <div class="grid two-col">
      <div class="card" data-reveal><h3>${t('Buyurtma yo\'li')}</h3>${funnel(r.funnel)}
        <div class="insights"><div><b>${r.avg_accept_minutes == null ? '—' : r.avg_accept_minutes < 1 ? t('1 daqiqadan kam') : `${r.avg_accept_minutes} ${t('daq')}`}</b><span>${t("Tozalovchi topilguncha o'rtacha vaqt")}</span></div>
          <div><b>${r.repeat_rate != null ? `${r.repeat_rate}%` : '—'}</b><span>${t('Qayta buyurtma beruvchi mijozlar')}</span></div></div></div>
      <div class="card" data-reveal><h3>${t('Eng yaxshi tozalovchilar')}</h3>
        ${r.top_cleaners.length ? html`<ol class="leaders">${r.top_cleaners.map((c, i) => html`<li data-drawer="user" data-arg="${c.id}" role="button" tabindex="0"><span class="rank">${i + 1}</span><div class="avatar">${c.name[0]}</div><div class="grow"><b>${c.name}</b> ${levelBadge(c.level)}
          <small>${c.completed} ${t('ish')} · ${money(c.earned)}${c.rating ? html` · <span class="stars">${stars(c.rating)}</span> ${c.rating}` : ''}</small></div></li>`)}</ol>` : html`<p class="muted">${t("Ma'lumot yo'q")}</p>`}</div>
    </div>
    <div class="grid two-col"><div class="card" data-reveal><h3>${t('Xizmatlar bo\'yicha')}</h3>${bars(r.by_service)}</div><div class="card" data-reveal><h3>${t('Tumanlar bo\'yicha')}</h3>${bars(r.by_area)}</div></div>`,
  };
}

export const analyticsRoutes = [{ path: '/admin/analytics', roles: ['admin'], render: analytics }];
