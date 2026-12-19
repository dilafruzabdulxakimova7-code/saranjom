// Batafsil panellari ro'yxati: har bir nom — bitta turdagi ma'lumot (buyurtma, foydalanuvchi, ko'rsatkich, daraja...).
// Elementga data-drawer="nom" data-arg="qiymat" yozilsa, bosilganda shu yerdagi yuklovchi ishlaydi.
import { drawerBack, drawerRetry, closeDrawer, openDrawer } from './drawer.js';
import { act } from './bus.js';
import { fmtDate, fmtMin, fmtNum, fmtStamp, get, html, icon, loadCatalog, loc, money, state, stars, statusBadge, t, todayStr } from './core.js';
import { delta, levelBadge, levelCard, LEVELS, ratingDist, ring } from './ui.js';
import { quoteTable } from './views-public.js';
import { timeline } from './views-shared.js';
import { bucket, revenueChart } from './views-analytics.js';

const bookingPath = (id) => ({ customer: `/customer/bookings/${id}`, cleaner: `/cleaner/jobs/${id}`, admin: `/admin/bookings/${id}` })[state.user.role];
const periodDays = () => { const d = +new URLSearchParams(location.hash.split('?')[1] || '').get('d'); return [7, 30, 90].includes(d) ? d : 30; };
const none = () => html`<p class="muted">${t("Ma'lumot yo'q")}</p>`;
const section = (label) => html`<div class="dr-section">${label}</div>`;
const stat = (label, value) => html`<div class="dr-stat"><b>${value}</b><span>${label}</span></div>`;
const kv = (pairs) => html`<dl class="dr-kv">${pairs.filter(Boolean).map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;
const bookRow = (b, who = '') => html`<button type="button" class="dr-row" data-drawer="booking" data-arg="${b.id}"><span class="dr-main"><b>№${b.id} · ${loc(b, 'service_name')}</b><small>${fmtDate(b.scheduled_at)} · ${loc(b, 'area_name')}${who ? ` · ${who}` : ''}</small></span>
  <span class="dr-side">${statusBadge(b.status)}${b.price_total != null ? html`<b>${money(b.price_total)}</b>` : b.price != null ? html`<b>${money(b.price)}</b>` : ''}</span></button>`;
const list = (items, fn) => (items.length ? html`${items.map(fn)}` : none());
const personRow = (u, hint) => html`<button type="button" class="dr-row" data-drawer="user" data-arg="${u.id}"><span class="dr-main"><b>${u.full_name}</b><small>${u.email}</small></span><span class="dr-side">${hint}</span></button>`;
const bars = (items, key = 'count') => { const max = Math.max(1, ...items.map((x) => x[key])); return items.length ? html`<ul class="dr-bars">${items.map((x) => html`<li><div class="row between"><span>${loc(x)}</span><b>${key === 'total' ? money(x.total) : x[key]}</b></div><span class="fbar"><i style="width:${Math.round((x[key] / max) * 100)}%"></i></span></li>`)}</ul>` : none(); };
const goLink = (path, label, cls = '') => html`<a class="btn ${cls}" href="#${path}" data-act="drawer-close">${label}</a>`;

export const DRAWERS = {
  // ---- buyurtma (barcha rollar) ----
  async booking(id) {
    const [{ booking: b }, cat] = await Promise.all([get(`/api/bookings/${id}`), loadCatalog()]);
    const role = state.user.role, p = b.progress;
    const pay = role === 'admin' ? [[t('Jami'), money(b.price_total)], [t('Komissiya'), money(b.commission)], [t('Tozalovchi ulushi'), money(b.cleaner_payout)]] : role === 'cleaner' ? [[t('Sizning ulushingiz'), money(b.cleaner_payout)]] : [[t('Jami'), money(b.price_total)]];
    return { ic: 'list', title: `№${b.id} · ${loc(b, 'service_name')}`, subtitle: `${fmtDate(b.scheduled_at)} · ${loc(b, 'area_name')}`,
      html: html`<div class="row between wrap">${statusBadge(b.status)}${p?.total && ['in_progress', 'completed'].includes(b.status) ? html`<span class="row gap">${ring((p.done / p.total) * 100, `${p.done}/${p.total}`, 56)}</span>` : ''}</div>
        ${section(t("Ma'lumotlar"))}${kv([[t('Vaqt'), `${fmtDate(b.scheduled_at)} (${fmtMin(b.duration_min)})`], [t('Xonalar / hammomlar'), `${b.rooms} / ${b.bathrooms}`],
          b.address && [t('Manzil'), `${b.address.street}${b.address.apartment ? ', ' + b.address.apartment : ''}`], b.customer && role !== 'customer' && [t('Mijoz'), `${b.customer.full_name}${b.customer.phone ? ' · ' + b.customer.phone : ''}`],
          b.cleaner && role !== 'cleaner' && [t('Tozalovchi'), `${b.cleaner.full_name}${b.cleaner.rating ? ' · ' + b.cleaner.rating + ' ★' : ''}`], [t("To'lov"), `${t({ cash: 'Naqd', test_card: 'Sinov karta' }[b.payment_method])} · ${t({ unpaid: "To'lanmagan", paid: "To'langan", refunded: 'Qaytarilgan' }[b.payment_status])}`], ...pay])}
        ${b.price_breakdown ? html`${section(t('Narx'))}${quoteTable({ total: b.price_total, lines: b.price_breakdown }, cat.extras)}` : ''}
        ${b.review ? html`${section(t('Baho'))}<div class="stars">${stars(b.review.rating)}</div><p>${b.review.comment || ''}</p>` : ''}
        ${b.events?.length ? html`${section(t('Holat tarixi'))}${timeline(b.events)}` : ''}
        <div class="dr-actions">${goLink(bookingPath(b.id), t("To'liq ochish"))}${role !== 'cleaner' && b.status !== 'cancelled' ? goLink(`/doc/contract/${b.id}`, t('Shartnoma'), 'ghost') : ''}${b.status === 'completed' ? goLink(`/doc/act/${b.id}`, t('Dalolatnoma'), 'ghost') : ''}${b.cleaner && b.customer || role !== 'admin' ? html`<a class="btn ghost" href="#/chat/${b.id}" data-act="drawer-close">${icon('chat', 18)} ${t('Chat')}</a>` : ''}</div>` };
  },

  // ---- admin: bosh sahifa ko'rsatkichlari ----
  async kpi(arg) {
    const META = { today: ['Bugungi buyurtmalar', 'list'], pending: ['Tozalovchi kutayotgan', 'clock'], active: ['Jarayonda', 'bolt'], completed: ['Bajarilgan', 'check'], revenue: ['Aylanma', 'cash'], commission: ['Komissiya', 'tag'], customers: ['Mijozlar', 'user'], cleaners: ['Tozalovchilar', 'users'] };
    const [label, ic] = META[arg];
    if (['today', 'pending', 'active', 'completed'].includes(arg)) {
      const q = { today: 'limit=100', pending: 'status=pending&limit=100', active: 'group=active&limit=100', completed: 'status=completed&limit=40' }[arg];
      let items = (await get(`/api/bookings?${q}`)).items;
      if (arg === 'today') items = items.filter((b) => b.scheduled_at.startsWith(todayStr()) && b.status !== 'cancelled');
      if (arg === 'active') items = items.filter((b) => ['accepted', 'in_progress'].includes(b.status));
      return { ic, title: t(label), subtitle: `${items.length} ${t('ta')}`, html: html`${list(items, (b) => bookRow(b, b.cleaner?.full_name || ''))}<div class="dr-actions">${goLink('/admin/bookings', t('Barcha buyurtmalar'))}</div>` };
    }
    if (arg === 'revenue' || arg === 'commission') {
      const r = await get('/api/admin/analytics?days=30'), k = r.kpis;
      return { ic, title: t(label), subtitle: t('Oxirgi 30 kun'), html: html`<div class="dr-stats">${stat(t('Aylanma'), money(k.revenue.value))}${stat(t('Komissiya'), money(k.commission.value))}${stat(t("O'rtacha buyurtma"), money(k.avg_order.value))}</div>
        <p>${delta(k.revenue.value, k.revenue.prev)} <small class="inl">${t("Oldingi davr: {n}", { n: money(k.revenue.prev) })}</small></p>
        ${section(t('Kunlik daromad'))}${revenueChart(bucket(r.trend))}${section(t("Xizmatlar bo'yicha"))}${bars(r.by_service)}
        ${section(t('Eng yaxshi tozalovchilar'))}${list(r.top_cleaners, (c) => personRow({ id: c.id, full_name: c.name, email: `${c.completed} ${t('ish')} · ${money(c.earned)}` }, levelBadge(c.level)))}
        <div class="dr-actions">${goLink('/admin/analytics', t('Tahlil'))}<a class="btn ghost" href="/api/admin/reports/bookings.csv">${icon('download', 18)} ${t('Yuklab olish')}</a></div>` };
    }
    if (arg === 'customers') {
      const r = await get('/api/admin/users?role=customer&limit=30');
      return { ic, title: t(label), subtitle: `${r.total} ${t('ta')}`, html: html`${list(r.items, (u) => personRow(u, html`<b>${u.bookings}</b><small>${t('Buyurtmalar')}</small>`))}<div class="dr-actions">${goLink('/admin/users?role=customer', t('Hammasi'))}</div>` };
    }
    const r = await get('/api/admin/cleaners');
    return { ic, title: t(label), subtitle: `${r.items.length} ${t('ta')}`, html: html`${list(r.items, (u) => personRow(u, html`<span class="badge ${u.status === 'approved' ? 'ok' : u.status === 'pending' ? 'warn' : 'bad'}">${t({ pending: 'Ariza', approved: 'Tasdiqlangan', rejected: 'Rad etilgan' }[u.status])}</span><small>${u.completed} ${t('ish')}${u.rating ? ` · ${u.rating} ★` : ''}</small>`))}<div class="dr-actions">${goLink('/admin/cleaners', t('Hammasi'))}</div>` };
  },

  // ---- admin: foydalanuvchi ----
  async user(id) {
    const { user: u } = await get(`/api/admin/users/${id}`);
    const st = u.stats || {};
    return { ic: 'user', title: u.full_name, subtitle: `${u.email}${u.phone ? ' · ' + u.phone : ''}`,
      html: html`<div class="row gap wrap"><span class="badge info">${t({ customer: 'Mijoz', cleaner: 'Tozalovchi', admin: 'Administrator' }[u.role])}</span>${u.is_active ? '' : html`<span class="badge bad">${t('bloklangan')}</span>`}${u.is_demo ? html`<span class="badge">${t('demo')}</span>` : ''}${u.level ? levelBadge(u.level.level) : ''}</div>
        ${u.block_reason ? html`<p class="dr-note">${u.block_reason}</p>` : ''}
        <div class="dr-stats" style="margin-top:14px">${stat(t('Buyurtmalar'), fmtNum(st.bookings || 0))}${stat(t('Bajarilgan'), fmtNum(st.completed || 0))}${u.role === 'cleaner' ? stat(t('Topgan'), money(st.earned || 0)) : stat(t('Jami sarflangan'), money(st.spent || 0))}${u.rating?.avg ? stat(t('Reyting'), `${u.rating.avg} ★`) : ''}</div>
        ${section(t("Ma'lumotlar"))}${kv([[t("Ro'yxatdan o'tgan"), fmtStamp(u.created_at)], [t('Oxirgi faollik'), u.last_seen ? fmtStamp(u.last_seen) : '—'], [t('Til'), { uz: "O'zbekcha", ru: 'Русский', en: 'English' }[u.lang]], u.cleaner && [t('Tajriba'), `${u.cleaner.experience_years} ${t('yil')}`], u.cleaner && [t('Hududlar'), (u.areas || []).length], u.documents && [t('Hujjatlar'), u.documents.length ? u.documents.map((d) => t({ id_card: 'Shaxsni tasdiqlovchi hujjat', photo: 'Fotosurat', reference: 'Tavsiyanoma' }[d.kind])).join(', ') : '—'], [t('Shikoyatlar'), u.complaints]])}
        ${u.level?.next ? html`${section(t('Daraja'))}${levelCard(u.level, false)}` : ''}
        ${u.cleaner?.bio ? html`${section(t("O'zingiz haqingizda"))}<p>${u.cleaner.bio}</p>` : ''}
        ${section(t('Buyurtmalar'))}${list(u.bookings, (b) => bookRow(b))}
        ${u.id === state.user.id ? '' : html`<div class="dr-actions"><button class="btn ghost" data-act="usr-block" data-id="${u.id}" data-block="${u.is_active ? 1 : 0}">${u.is_active ? t('Bloklash') : t('Blokdan chiqarish')}</button><button class="btn ghost" data-act="usr-role" data-id="${u.id}" data-role="${u.role}">${t("Rolni o'zgartirish")}</button></div>`}` };
  },

  // ---- admin tahlili ----
  async akpi(arg) {
    const days = periodDays(), r = await get(`/api/admin/analytics?days=${days}`), k = r.kpis[arg];
    const META = { revenue: ['Daromad (aylanma)', 'cash', 'completed', "Bajarilgan buyurtmalar narxining yig'indisi (ish sanasi bo'yicha)."], completed: ['Bajarilgan buyurtmalar', 'check', 'completed', "Davrda bajarilgan buyurtmalar soni."],
      jobs: ['Rejalashtirilgan ishlar', 'list', 'jobs', "Davrga rejalashtirilgan barcha buyurtmalar (bekor qilinganlar ham)."], avg_order: ["O'rtacha buyurtma", 'tag', 'completed', "Daromadni bajarilgan buyurtmalar soniga bo'lish."],
      cancel_rate: ['Bekor qilinganlar', 'flag', 'cancelled', "Bekor qilingan buyurtmalarning rejalashtirilgan ishlarga nisbati."], rating: ["O'rtacha baho", 'star', 'reviewed', "Davrdagi ishlarga qoldirilgan ko'rinadigan sharhlarning o'rtacha bahosi."] };
    const [label, ic, kind, how] = META[arg];
    const items = (await get(`/api/admin/analytics/jobs?days=${days}&kind=${kind}`)).items;
    const fmt = (v) => (['revenue', 'avg_order'].includes(arg) ? money(v) : arg === 'cancel_rate' ? `${v}%` : arg === 'rating' ? (v ? `${v} ★` : '—') : fmtNum(v));
    return { ic, title: t(label), subtitle: t('Oxirgi {n} kun', { n: days }),
      html: html`<div class="dr-stats">${stat(t('Hozir'), fmt(k.value))}${stat(t('Oldingi davr'), fmt(k.prev))}</div><p>${delta(k.value, k.prev, arg !== 'cancel_rate')}</p>
        <p class="dr-note">${icon('info', 16)} ${t(how)}</p>${arg === 'revenue' ? html`${section(t("Xizmatlar bo'yicha"))}${bars(r.by_service)}` : ''}${section(t('Buyurtmalar'))}${list(items, (b) => bookRow(b, b.cleaner || ''))}` };
  },
  async slot(arg) {
    const [wd, hour] = arg.split(':').map(Number), days = periodDays();
    const names = { uz: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'], ru: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] }[document.documentElement.lang] || [];
    const items = (await get(`/api/admin/analytics/jobs?days=${days}&kind=slot&weekday=${wd}&hour=${hour}`)).items;
    return { ic: 'calendar', title: `${names[wd]} ${hour}:00`, subtitle: `${items.length} ${t('ta')} · ${t('Oxirgi {n} kun', { n: days })}`, html: html`<p class="dr-note">${icon('info', 16)} ${t("Bekor qilinmagan buyurtmalar. Tozalovchilarni shu vaqtga rejalashtiring.")}</p>${list(items, (b) => bookRow(b, b.cleaner || ''))}` };
  },
  async day(arg) {
    const items = (await get(`/api/admin/analytics/jobs?kind=day&date=${arg}`)).items;
    return { ic: 'calendar', title: arg.split('-').reverse().join('.'), subtitle: `${items.length} ${t('ta')}`, html: html`${list(items, (b) => bookRow(b, b.cleaner || ''))}` };
  },
  async funnel(arg) {
    const days = periodDays(), names = { jobs: 'Rejalashtirilgan ishlar', staffed: 'Tozalovchi topildi', completed: 'Bajarildi', reviewed: 'Baholandi' };
    const items = (await get(`/api/admin/analytics/jobs?days=${days}&kind=${arg}`)).items;
    return { ic: 'list', title: t(names[arg]), subtitle: `${items.length} ${t('ta')} · ${t('Oxirgi {n} kun', { n: days })}`, html: html`${list(items, (b) => bookRow(b, b.cleaner || ''))}` };
  },

  // ---- tozalovchi ----
  async level() {
    const d = await get('/api/cleaner/dashboard'), lv = d.level;
    const order = lv.ladder.map((x) => x.level), at = order.indexOf(lv.level);
    return { ic: 'award', title: t('Daraja va yutuqlar'), subtitle: t(LEVELS[lv.level]), html: html`${levelCard(lv, false)}${section(t('Darajalar yo\'li'))}
      <ol class="dr-ladder">${lv.ladder.map((x, i) => html`<li class="${i === at ? 'now' : i < at ? 'done' : ''}">${levelBadge(x.level)}<span>${x.completed ? html`${x.completed} ${t('ish')}${x.rating ? ` · ${t('Reyting')} ${x.rating}+` : ''}${x.reviews ? ` · ${x.reviews} ${t('sharh')}` : ''}` : t('Boshlang\'ich daraja')}</span>${i < at ? icon('check', 18) : i === at ? html`<b>${t('Hozir')}</b>` : ''}</li>`)}</ol>
      <p class="dr-note">${icon('info', 16)} ${t("Daraja bajarilgan ishlar va mijozlar bahosidan avtomatik hisoblanadi; qo'lda berilmaydi. Mijozlar uni sizning profilingizda ko'radi.")}</p>` };
  },
  async earn(arg) {
    const r = await get(`/api/cleaner/earnings${arg ? `?month=${arg}` : ''}`);
    return { ic: 'cash', title: t('Daromad'), subtitle: `${r.month.slice(5)}.${r.month.slice(0, 4)}`, html: html`<div class="dr-stats">${stat(t('Shu oy daromadi'), money(r.total))}${stat(t('Bajarilgan ishlar'), r.jobs)}${stat(t("Bir ishga o'rtacha"), money(r.avg))}</div><p>${delta(r.total, r.prev_total)}</p>
      ${section(t("Xizmatlar bo'yicha"))}${bars(r.by_service, 'total')}${section(t('Bajarilgan ishlar'))}${list(r.items, (i) => html`<button type="button" class="dr-row" data-drawer="booking" data-arg="${i.id}"><span class="dr-main"><b>№${i.id} · ${loc(i, 'service_name')}</b><small>${fmtDate(i.scheduled_at)} · ${loc(i, 'area_name')}</small></span><span class="dr-side"><b>${money(i.payout)}</b></span></button>`)}
      <div class="dr-actions">${goLink(`/cleaner/earnings?m=${r.month}`, t('Batafsil'))}</div>` };
  },
  async rating(arg) {
    const [r, d] = await Promise.all([get('/api/cleaner/reviews'), get('/api/cleaner/dashboard')]);
    const items = arg && arg !== 'all' ? r.items.filter((x) => String(x.rating) === arg) : r.items;
    return { ic: 'star', title: t('Baholar'), subtitle: `${d.rating.avg || '—'} ★ · ${d.rating.n} ${t('sharh')}`, html: html`${ratingDist(d.rating_dist, false)}${section(arg && arg !== 'all' ? `${arg} ★` : t('Sharhlar'))}
      ${items.length ? items.map((x) => html`<button type="button" class="dr-row" data-drawer="booking" data-arg="${x.booking_id}"><span class="dr-main"><span class="stars">${stars(x.rating)}</span><small>${x.comment || t('Izohsiz baho')}</small></span><span class="dr-side"><small>№${x.booking_id}</small></span></button>`) : none()}` };
  },
  async upcoming() {
    const items = (await get('/api/bookings?group=active&limit=50')).items;
    return { ic: 'list', title: t('Kutilayotgan ishlar'), subtitle: `${items.length} ${t('ta')}`, html: html`${list(items, (b) => bookRow(b, b.customer?.full_name || ''))}<div class="dr-actions">${goLink('/cleaner/schedule', t('Jadval'))}</div>` };
  },

  // ---- mijoz ----
  async cstat(arg) {
    const isActive = arg === 'active', month = /^\d{4}-\d{2}$/.test(arg) ? arg : '';
    const all = (await get(`/api/bookings?group=${isActive ? 'active' : 'past'}&limit=100`)).items;
    const items = isActive ? all : all.filter((b) => b.status === 'completed' && (!month || b.scheduled_at.startsWith(month)));
    const spent = items.reduce((s, b) => s + (b.price_total || 0), 0);
    const title = isActive ? t('Faol buyurtmalar') : month ? `${month.slice(5)}.${month.slice(0, 4)}` : arg === 'spent' ? t('Jami sarflangan') : t('Bajarilgan');
    return { ic: isActive ? 'clock' : 'cash', title, subtitle: `${items.length} ${t('ta')}${isActive ? '' : ` · ${money(spent)}`}`, html: html`${isActive ? '' : html`<div class="dr-stats">${stat(t('Jami sarflangan'), money(spent))}${stat(t('Bajarilgan'), items.length)}${stat(t("O'rtacha buyurtma"), money(items.length ? Math.round(spent / items.length) : 0))}</div>${section(t('Buyurtmalar'))}`}${list(items, (b) => bookRow(b, b.cleaner?.full_name || ''))}<div class="dr-actions">${goLink('/customer/bookings', t('Buyurtmalarim'))}</div>` };
  },
};

export const openByName = (name, arg) => { if (DRAWERS[name]) openDrawer(() => DRAWERS[name](arg)); };
act['drawer-close'] = () => closeDrawer(false);
act['drawer-back'] = () => drawerBack();
act['drawer-retry'] = () => drawerRetry();
