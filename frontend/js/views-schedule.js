// Tozalovchi: haftalik jadval va daromad tahlili.
import { inputs } from './bus.js';
import { fmtNum, get, html, icon, lang, loc, money, stars, t } from './core.js';
import { delta } from './ui.js';
import { banner, empty } from './views-shared.js';

const DAYS = { uz: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'], ru: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] };
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (s, n) => iso(new Date(Date.parse(s + 'T00:00:00Z') + n * 86400000));
const tashkentToday = () => iso(new Date(Date.now() + 5 * 3600000));
const monday = (s) => addDays(s, -((new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7));
const dm = (s) => `${s.slice(8, 10)}.${s.slice(5, 7)}`;
const clock = (stamp, minutes) => { const [h, m] = stamp.slice(11, 16).split(':').map(Number), e = h * 60 + m + minutes; return `${stamp.slice(11, 16)}–${String(Math.floor(e / 60) % 24).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}`; };

const jobCard = (b) => html`<a class="sched-job ${b.status}" href="#/cleaner/jobs/${b.id}" data-drawer="booking" data-arg="${b.id}"><span class="sj-time">${clock(b.scheduled_at, b.duration_min)}</span><b>${loc(b, 'service_name')}</b>
  <small>${loc(b, 'area_name')}${b.customer ? ` · ${b.customer.full_name.split(' ')[0]}` : ''}</small><small class="sj-pay">${money(b.cleaner_payout)}</small>
  ${b.status === 'in_progress' && b.progress?.total ? html`<span class="mini-bar"><i style="width:${Math.round((b.progress.done / b.progress.total) * 100)}%"></i></span>` : ''}</a>`;

async function schedule({ query }) {
  const today = tashkentToday();
  const start = /^\d{4}-\d{2}-\d{2}$/.test(query.get('w') || '') ? monday(query.get('w')) : monday(today);
  const { items } = await get(`/api/cleaner/schedule?start=${start}`);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const byDay = Object.fromEntries(days.map((d) => [d, items.filter((b) => b.scheduled_at.slice(0, 10) === d)]));
  const earn = items.reduce((s, b) => s + (b.cleaner_payout || 0), 0);
  return {
    title: t('Jadval'),
    html: html`${banner('cleaner', t('Jadval'), `${dm(days[0])} — ${dm(days[6])}.${days[6].slice(0, 4)}`, html`<span class="chip-info">${icon('list', 16)} ${items.length} ${t('ish')}</span><span class="chip-info">${icon('cash', 16)} ${money(earn)}</span>`)}
    <div class="row between wrap week-nav"><a class="btn ghost sm" href="#/cleaner/schedule?w=${addDays(start, -7)}">← ${t('Oldingi hafta')}</a>
      ${start === monday(today) ? '' : html`<a class="btn ghost sm" href="#/cleaner/schedule">${t('Bugun')}</a>`}<a class="btn ghost sm" href="#/cleaner/schedule?w=${addDays(start, 7)}">${t('Keyingi hafta')} →</a></div>
    <div class="sched">${days.map((d, i) => html`<section class="sched-day ${d === today ? 'today' : ''}" aria-label="${DAYS[lang][i]} ${dm(d)}"><header><b>${DAYS[lang][i]}</b><span>${dm(d)}${d === today ? html` <span class="badge ok">${t('Bugun')}</span>` : ''}</span></header>
      ${byDay[d].length ? byDay[d].map(jobCard) : html`<p class="sched-empty">${t("Bo'sh kun")}</p>`}</section>`)}</div>
    ${items.length ? '' : empty(t('Bu haftada ishlar yo\'q'), html`<a class="btn" href="#/cleaner/offers">${t('Takliflar')}</a>`)}`,
  };
}

const monthLabel = (m) => `${m.slice(5)}.${m.slice(0, 4)}`;
const barList = (items) => { const max = Math.max(1, ...items.map((x) => x.total)); return html`<ul class="funnel">${items.map((x) => html`<li><div class="row between"><span>${loc(x)} <small class="inl">× ${x.count}</small></span><b>${money(x.total)}</b></div><span class="fbar"><i style="width:${Math.round((x.total / max) * 100)}%"></i></span></li>`)}</ul>`; };

async function earnings({ query }) {
  const [d, dash] = await Promise.all([get(`/api/cleaner/earnings${/^\d{4}-\d{2}$/.test(query.get('m') || '') ? `?month=${query.get('m')}` : ''}`), get('/api/cleaner/dashboard')]);
  const months = [...new Set([d.month, ...d.months])].sort().reverse();
  const max = Math.max(1, ...dash.monthly.map((m) => m.total));
  return {
    title: t('Daromad'),
    html: html`${banner('cleaner', t('Daromad'), monthLabel(d.month))}
    <div class="row between wrap"><label class="field inline-field"><span>${t('Oy')}</span><select data-input="earn-month">${months.map((m) => html`<option value="${m}" ${m === d.month ? 'selected' : ''}>${monthLabel(m)}</option>`)}</select></label></div>
    <div class="grid kpis2">
      <div class="kpi2" data-reveal><div class="kpi2-top"><span class="ic-bub sm">${icon('cash', 18)}</span>${delta(d.total, d.prev_total)}</div><b>${money(d.total)}</b><span>${t('Shu oy daromadi')}</span></div>
      <div class="kpi2" data-reveal><div class="kpi2-top"><span class="ic-bub sm">${icon('check', 18)}</span></div><b>${fmtNum(d.jobs)}</b><span>${t('Bajarilgan ishlar')}</span></div>
      <div class="kpi2" data-reveal><div class="kpi2-top"><span class="ic-bub sm">${icon('tag', 18)}</span></div><b>${money(d.avg)}</b><span>${t("Bir ishga o'rtacha")}</span></div>
      <div class="kpi2" data-reveal><div class="kpi2-top"><span class="ic-bub sm">${icon('award', 18)}</span></div><b>${money(d.best_month_total)}</b><span>${t('Eng yaxshi oy')}</span></div></div>
    <div class="grid two-col"><div class="card" data-reveal><h3>${t('Oylik daromad')}</h3><div class="chart" aria-hidden="true">${dash.monthly.map((m) => html`<div class="col" title="${monthLabel(m.month)}: ${money(m.total)}" data-drawer="earn" data-arg="${m.month}" role="button" tabindex="0"><i class="${m.total ? '' : 'zero'}" style="height:${Math.round((m.total / max) * 100)}%"></i><small>${m.month.slice(5)}</small></div>`)}</div></div>
      <div class="card" data-reveal><h3>${t('Xizmatlar bo\'yicha')}</h3>${d.by_service.length ? barList(d.by_service) : html`<p class="muted">${t("Ma'lumot yo'q")}</p>`}</div></div>
    <h2>${t('Bajarilgan ishlar')}</h2>
    ${d.items.length ? html`<div class="card table-card"><table class="mini earn"><thead><tr><th>${t('Sana')}</th><th>${t('Xizmat')}</th><th>${t('Hudud')}</th><th class="right">${t('Daromad')}</th></tr></thead>
      <tbody>${d.items.map((i) => html`<tr><td>${i.scheduled_at.slice(8, 10)}.${i.scheduled_at.slice(5, 7)}</td><td><a href="#/cleaner/jobs/${i.id}">${loc(i, 'service_name')}</a></td><td>${loc(i, 'area_name')}</td><td class="right"><b>${money(i.payout)}</b></td></tr>`)}</tbody>
      <tfoot><tr><td colspan="3">${t('Jami')}</td><td class="right"><b>${money(d.total)}</b></td></tr></tfoot></table></div>` : empty(t("Bu oyda bajarilgan ish yo'q"))}`,
  };
}

inputs['earn-month'] = (el) => { location.hash = `#/cleaner/earnings?m=${el.value}`; };

export const scheduleRoutes = [{ path: '/cleaner/schedule', roles: ['cleaner'], render: schedule }, { path: '/cleaner/earnings', roles: ['cleaner'], render: earnings }];
