// Administrator: panel, buyurtmalar, foydalanuvchilar, arizalar, katalog, sozlamalar, sharhlar, shikoyatlar, to'lovlar, audit, xabarlar.
import { act, forms, inputs, refresh } from './bus.js';
import { icon, closeModal, confirmBox, fmtDate, fmtMin, fmtStamp, formData, get, go, html, loadCatalog, loc, modal, money, post, put, stars, state, statusBadge, t, toast, PAY, PAYSTATE, raw } from './core.js';
import { DOC_LABELS, EVENTS, banner, bookingRow, empty, extrasText, timeline } from './views-shared.js';
import { liveCard, photosCard, tracker } from './views-progress.js';
import { mountTrack, trackCard } from './views-track.js';

const R = ['admin'];
const bar = (v, max) => raw(`<span class="bar"><i style="width:${max ? Math.max(2, Math.round((v / max) * 100)) : 0}%"></i></span>`);

const EV_ICON = { created: 'plus', accepted: 'user', released: 'repeat', started: 'bolt', completed: 'check', confirmed: 'star', cancelled: 'x', cancelled_late: 'x', expired: 'clock', assigned: 'user', unassigned: 'x' };
const ago = (stamp) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(stamp.replace(' ', 'T') + 'Z')) / 60000));
  return m < 1 ? t('hozirgina') : m < 60 ? t('{n} daqiqa oldin', { n: m }) : m < 1440 ? t('{n} soat oldin', { n: Math.round(m / 60) }) : t('{n} kun oldin', { n: Math.round(m / 1440) });
};
const stat = (ic, label, value, arg) => html`<button type="button" class="kpi2 drill" data-reveal data-drawer="kpi" data-arg="${arg}"><div class="kpi2-top"><span class="ic-bub sm">${icon(ic, 18)}</span></div><b>${value}</b><span>${label}</span></button>`;

async function dashboard() {
  const d = await get('/api/admin/dashboard');
  const tt = d.totals, max = Math.max(1, ...d.daily.map((x) => x.count));
  const todo = [[tt.unstaffed_soon, 'clock', t("ta buyurtma 6 soatda boshlanadi, lekin tozalovchi yo'q"), '/admin/bookings?status=pending', 'bad'], [tt.applications, 'users', t('ta yangi tozalovchi arizasi'), '/admin/cleaners?status=pending', 'warn'],
    [tt.open_complaints, 'flag', t('ta ochiq shikoyat'), '/admin/complaints', 'bad'], [tt.messages, 'mail', t('ta yangi aloqa xabari'), '/admin/messages', 'info']].filter(([n]) => n);
  return { title: t('Panel'), html: html`${banner('admin', t('Boshqaruv paneli'), t("Buyurtmalar, arizalar va moliya bir joyda"),
      html`<a class="btn light" href="#/admin/analytics">${icon('trend', 18)} ${t('Tahlil')}</a><button type="button" class="btn ghost-light" data-act="palette">${icon('search', 18)} ${t('Qidirish')} <kbd>Ctrl K</kbd></button>`)}
    <div class="grid todo-grid">${todo.length ? todo.map(([n, ic, text, href, tone]) => html`<a class="todo ${tone}" data-reveal href="#${href}"><span class="ic-bub">${icon(ic, 22)}</span><b>${n}</b><span>${text}</span><span class="go">→</span></a>`)
      : html`<div class="todo ok" data-reveal><span class="ic-bub">${icon('check', 22)}</span><span>${t('Diqqat talab qiladigan ish yo\'q. Hammasi joyida')}</span></div>`}</div>
    <div class="grid kpis2">
      ${stat('list', t('Bugungi buyurtmalar'), html`<span data-count="${tt.today}">${tt.today}</span>`, 'today')}${stat('clock', t('Tozalovchi kutayotgan'), html`<span data-count="${tt.pending}">${tt.pending}</span>`, 'pending')}
      ${stat('bolt', t('Jarayonda'), html`<span data-count="${tt.accepted + tt.in_progress}">${tt.accepted + tt.in_progress}</span>`, 'active')}${stat('check', t('Bajarilgan'), html`<span data-count="${tt.completed}">${tt.completed}</span>`, 'completed')}
      ${stat('cash', t('Aylanma'), money(tt.revenue), 'revenue')}${stat('tag', t('Komissiya'), money(tt.commission), 'commission')}
      ${stat('user', t('Mijozlar'), html`<span data-count="${tt.customers}">${tt.customers}</span>`, 'customers')}${stat('users', t('Tozalovchilar'), html`<span data-count="${tt.cleaners}">${tt.cleaners}</span>`, 'cleaners')}</div>
    <div class="grid two-col"><div class="card" data-reveal><h3>${t('Oxirgi 14 kun (buyurtmalar)')}</h3><div class="chart">${d.daily.map((x) => html`<div class="col" title="${x.key}: ${x.count}" data-drawer="day" data-arg="${x.key}" role="button" tabindex="0"><span>${x.count || ''}</span><i class="${x.count ? '' : 'zero'}" style="height:${Math.round((x.count / max) * 100)}%"></i><small>${x.key.slice(8)}</small></div>`)}</div>
        <p class="muted">${t("O'rtacha baho")}: ${d.rating.avg ? d.rating.avg + ' ★' : '—'} (${d.rating.n})</p></div>
      <div class="card" data-reveal><h3>${t('So\'nggi voqealar')}</h3>${d.recent.length ? html`<ul class="feed">${d.recent.map((e) => html`<li><a href="#/admin/bookings/${e.booking_id}" data-drawer="booking" data-arg="${e.booking_id}"><span class="ic-bub sm">${icon(EV_ICON[e.type] || 'list', 16)}</span><span class="grow"><b>${t(EVENTS[e.type] || e.type)}</b><small>№${e.booking_id} · ${loc(e, 'service_name')}</small></span><small class="when">${ago(e.created_at)}</small></a></li>`)}</ul>` : html`<p class="muted">${t("Ma'lumot yo'q")}</p>`}</div></div>
    <div class="grid two-col"><div class="card" data-reveal><h3>${t('Xizmatlar bo\'yicha')}</h3>${d.by_service.map((x) => html`<div class="row between"><span>${loc(x)}</span><b>${x.count}</b></div>${bar(x.count, d.by_service[0]?.count)}`)}</div>
    <div class="card" data-reveal><h3>${t('Tumanlar bo\'yicha')}</h3>${d.by_area.map((x) => html`<div class="row between"><span>${loc(x)}</span><b>${x.count}</b></div>${bar(x.count, d.by_area[0]?.count)}`)}</div></div>
    <div class="card" data-reveal><h3>${t('Hisobotni yuklab olish')}</h3><p class="muted">${t("Buyurtmalar jadvali (CSV, Excel'da ochiladi). Sana tanlanmasa hammasi olinadi.")}</p>
      <form data-form="adm-report" class="form"><div class="two"><label class="field"><span>${t('Dan')}</span><input type="date" name="from"></label><label class="field"><span>${t('Gacha')}</span><input type="date" name="to"></label></div>
      <button class="btn ghost" type="submit">${t('Yuklab olish')}</button></form></div>` };
}
forms['adm-report'] = (form) => {
  const q = new URLSearchParams([...new FormData(form)].filter(([, v]) => v));
  location.assign(`/api/admin/reports/bookings.csv${q.size ? '?' + q : ''}`);
};

async function bookings({ query }) {
  const status = query.get('status') || '', q = query.get('q') || '';
  const r = await get(`/api/bookings?limit=100${status ? '&status=' + status : ''}${q ? '&q=' + encodeURIComponent(q) : ''}`);
  const ST = ['', 'pending', 'accepted', 'in_progress', 'completed', 'cancelled'];
  return { title: t('Buyurtmalar'), html: html`<h1>${t('Buyurtmalar')}</h1>
    <div class="row gap wrap filters"><div class="tabs">${ST.map((s) => html`<a class="${s === status ? 'on' : ''}" href="#/admin/bookings${s ? '?status=' + s : ''}">${s ? statusBadge(s) : t('Hammasi')}</a>`)}</div>
    <form data-form="adm-search" class="row gap"><input name="q" value="${q}" inputmode="numeric" placeholder="№" aria-label="${t('Buyurtma raqami')}"><button class="btn ghost sm">${t('Qidirish')}</button></form></div>
    ${r.items.length ? r.items.map((b) => bookingRow(b, `/admin/bookings/${b.id}`)) : empty(t('Topilmadi'))}` };
}
forms['adm-search'] = (form) => go(`/admin/bookings?q=${encodeURIComponent(form.elements.q.value.trim())}`);

async function bookingDetail({ params }) {
  const { booking: b } = await get(`/api/bookings/${params.id}`);
  const open = ['pending', 'accepted', 'in_progress'].includes(b.status);
  return { title: `№${b.id}`, html: html`<div class="row gap"><a class="btn ghost sm" href="#/admin/bookings">← ${t('Orqaga')}</a></div>
    <div class="row between wrap"><h1>№${b.id} · ${loc(b, 'service_name')}</h1>${statusBadge(b.status)}</div>
    ${tracker(b)}${trackCard(b)}${liveCard(b, 'admin')}${photosCard(b, 'admin')}
    <div class="grid two-col"><div class="card"><table class="mini">
      <tr><td>${t('Vaqt')}</td><td>${fmtDate(b.scheduled_at)} (${fmtMin(b.duration_min)})</td></tr><tr><td>${t('Hudud')}</td><td>${loc(b, 'area_name')}</td></tr>
      <tr><td>${t('Manzil')}</td><td>${b.address.street}${b.address.apartment ? ', ' + b.address.apartment : ''}</td></tr>
      <tr><td>${t('Mijoz')}</td><td>${b.customer?.full_name} ${b.customer?.phone || ''}</td></tr><tr><td>${t('Tozalovchi')}</td><td>${b.cleaner ? `${b.cleaner.full_name} ${b.cleaner.phone || ''}` : '—'}</td></tr>
      <tr><td>${t('Xonalar / hammomlar')}</td><td>${b.rooms} / ${b.bathrooms}</td></tr>${b.extras.length ? html`<tr><td>${t("Qo'shimcha")}</td><td>${extrasText(b)}</td></tr>` : ''}
      <tr><td>${t('Jami')}</td><td><b>${money(b.price_total)}</b></td></tr><tr><td>${t('Komissiya')} (${b.commission_bps / 100}%)</td><td>${money(b.commission)}</td></tr><tr><td>${t('Tozalovchi ulushi')}</td><td>${money(b.cleaner_payout)}</td></tr>
      <tr><td>${t("To'lov")}</td><td>${t(PAY[b.payment_method])} · ${t(PAYSTATE[b.payment_status])}</td></tr>${b.note ? html`<tr><td>${t('Izoh')}</td><td>${b.note}</td></tr>` : ''}</table></div>
    <div><div class="card"><h3>${t('Holat tarixi')}</h3>${timeline(b.events)}</div>
      <div class="row gap wrap">${open ? html`<button class="btn" data-act="adm-assign" data-id="${b.id}">${b.cleaner ? t("Tozalovchini almashtirish") : t('Tozalovchi tayinlash')}</button>` : ''}
      ${b.cleaner ? html`<a class="btn ghost" href="#/chat/${b.id}">💬 ${t('Chat')}</a>` : ''}
      <a class="btn ghost" href="#/doc/contract/${b.id}">${t('Shartnoma')}</a>${b.status === 'completed' ? html`<a class="btn ghost" href="#/doc/act/${b.id}">${t('Dalolatnoma')}</a>` : ''}</div></div></div>`, mount: () => mountTrack(b, 'admin') };
}
act['adm-assign'] = async (el) => {
  const r = await get('/api/admin/cleaners?status=approved');
  modal(html`<form data-form="assign" data-id="${el.dataset.id}" class="form"><h3>${t('Tozalovchi tayinlash')}</h3>
    <label class="field"><span>${t('Tozalovchi')}</span><select name="cleaner_id"><option value="">— ${t('olib tashlash')} —</option>${r.items.filter((c) => c.is_active).map((c) => html`<option value="${c.id}">${c.full_name} (${c.active_jobs} ${t('ish')}${c.rating ? ', ' + c.rating + '★' : ''})</option>`)}</select></label><p class="form-err" hidden></p>
    <div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn" type="submit">${t('Saqlash')}</button></div></form>`);
};
forms.assign = async (form) => { const v = form.elements.cleaner_id.value; await post(`/api/bookings/${form.dataset.id}/assign`, { cleaner_id: v ? +v : null }); closeModal(); toast(t('Saqlandi')); refresh(); };

async function users({ query }) {
  const role = query.get('role') || '', q = query.get('q') || '';
  const r = await get(`/api/admin/users?limit=100${role ? '&role=' + role : ''}${q ? '&q=' + encodeURIComponent(q) : ''}`);
  return { title: t('Foydalanuvchilar'), html: html`<h1>${t('Foydalanuvchilar')} <small class="muted">(${r.total})</small></h1>
    <div class="row gap wrap filters"><div class="tabs">${['', 'customer', 'cleaner', 'admin'].map((s) => html`<a class="${s === role ? 'on' : ''}" href="#/admin/users${s ? '?role=' + s : ''}">${s ? t({ customer: 'Mijozlar', cleaner: 'Tozalovchilar', admin: 'Adminlar' }[s]) : t('Hammasi')}</a>`)}</div>
    <form data-form="usr-search" class="row gap"><input name="q" value="${q}" placeholder="${t('Ism, email, telefon')}" aria-label="${t('Ism, email, telefon')}"><button class="btn ghost sm">${t('Qidirish')}</button></form></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Ism')}</th><th>Email</th><th>${t('Rol')}</th><th>${t('Buyurtmalar')}</th><th></th></tr></thead><tbody>
    ${r.items.map((u) => html`<tr class="${u.is_active ? '' : 'off'}"><td><button type="button" class="link-btn" data-drawer="user" data-arg="${u.id}">${u.full_name}</button>${u.is_demo ? html` <span class="badge">${t('demo')}</span>` : ''}${u.is_active ? '' : html` <span class="badge bad">${t('bloklangan')}</span>`}</td><td>${u.email}<br><small>${u.phone || ''}</small></td><td>${t({ customer: 'Mijoz', cleaner: 'Tozalovchi', admin: 'Admin' }[u.role])}</td><td>${u.bookings}</td>
      <td class="right">${u.id === state.user.id ? '' : html`<button class="btn ghost sm" data-act="usr-block" data-id="${u.id}" data-block="${u.is_active ? 1 : 0}">${u.is_active ? t('Bloklash') : t('Blokdan chiqarish')}</button> <button class="btn ghost sm" data-act="usr-role" data-id="${u.id}" data-role="${u.role}">${t('Rol')}</button>`}</td></tr>`)}</tbody></table></div>` };
}
forms['usr-search'] = (form) => go(`/admin/users?q=${encodeURIComponent(form.elements.q.value.trim())}`);
act['usr-block'] = async (el) => {
  if (el.dataset.block === '1') modal(html`<form data-form="block" data-id="${el.dataset.id}" class="form"><h3>${t('Foydalanuvchini bloklash')}</h3><label class="field"><span>${t('Sabab')}</span><input name="reason" required maxlength="300"></label><p class="form-err" hidden></p>
    <div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn danger" type="submit">${t('Bloklash')}</button></div></form>`);
  else { await post(`/api/admin/users/${el.dataset.id}/block`, { blocked: false }); toast(t('Bajarildi')); refresh(); }
};
forms.block = async (form) => { await post(`/api/admin/users/${form.dataset.id}/block`, { blocked: true, reason: form.elements.reason.value }); closeModal(); toast(t('Bloklandi')); refresh(); };
act['usr-role'] = (el) => modal(html`<form data-form="role" data-id="${el.dataset.id}" class="form"><h3>${t("Rolni o'zgartirish")}</h3><label class="field"><span>${t('Rol')}</span><select name="role">${['customer', 'cleaner', 'admin'].map((r) => html`<option value="${r}" ${r === el.dataset.role ? 'selected' : ''}>${t({ customer: 'Mijoz', cleaner: 'Tozalovchi', admin: 'Admin' }[r])}</option>`)}</select></label>
  <p class="muted">${t("Foydalanuvchi yangi rol bilan qayta kirishi kerak bo'ladi.")}</p><p class="form-err" hidden></p><div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn" type="submit">${t('Saqlash')}</button></div></form>`);
forms.role = async (form) => { await post(`/api/admin/users/${form.dataset.id}/role`, { role: form.elements.role.value }); closeModal(); toast(t('Saqlandi')); refresh(); };

async function cleaners({ query }) {
  const status = query.get('status') || '';
  const [r, cat] = await Promise.all([get(`/api/admin/cleaners${status ? '?status=' + status : ''}`), loadCatalog()]);
  const areaName = (id) => loc(cat.areas.find((a) => a.id === id) || {});
  return { title: t('Tozalovchilar'), html: html`<h1>${t('Tozalovchilar va arizalar')}</h1><div class="tabs">${['', 'pending', 'approved', 'rejected'].map((s) => html`<a class="${s === status ? 'on' : ''}" href="#/admin/cleaners${s ? '?status=' + s : ''}">${t({ '': 'Hammasi', pending: 'Arizalar', approved: 'Tasdiqlangan', rejected: 'Rad etilgan' }[s])}</a>`)}</div>
    ${r.items.length ? r.items.map((c) => html`<div class="card"><div class="row between wrap"><div><button type="button" class="link-btn" data-drawer="user" data-arg="${c.id}">${c.full_name}</button> <span class="badge ${c.status === 'approved' ? 'ok' : c.status === 'rejected' ? 'bad' : 'warn'}">${t({ pending: 'Ariza', approved: 'Tasdiqlangan', rejected: 'Rad etilgan' }[c.status])}</span>
      <small>${c.email} · ${c.phone || ''}</small><small>${t('Tajriba')}: ${c.experience_years} ${t('yil')} · ${c.completed} ${t('ish')}${c.rating ? ` · ${c.rating}★` : ''} · ${t('Topgan')}: ${money(c.earned)}</small>
      <small>${c.areas.length ? c.areas.map(areaName).join(', ') : t('Hududlar tanlanmagan')}</small>${c.bio ? html`<p>${c.bio}</p>` : ''}${c.reject_reason ? html`<small class="muted">${t('Sabab')}: ${c.reject_reason}</small>` : ''}
      ${c.documents.length ? html`<div class="chips">${c.documents.map((d) => html`<a class="chip" href="/api/documents/${d.id}" target="_blank" rel="noopener">📄 ${t(DOC_LABELS[d.kind])}</a>`)}</div>` : html`<small>${t('Hujjat yuklanmagan')}</small>`}</div>
      <div class="row gap">${c.status !== 'approved' ? html`<button class="btn sm" data-act="cl-approve" data-id="${c.id}">${t('Tasdiqlash')}</button>` : ''}${c.status !== 'rejected' ? html`<button class="btn ghost sm" data-act="cl-reject" data-id="${c.id}">${t('Rad etish')}</button>` : ''}</div></div></div>`) : empty(t("Bo'sh"))}` };
}
act['cl-approve'] = async (el) => { await post(`/api/admin/cleaners/${el.dataset.id}/approve`); toast(t('Tasdiqlandi')); refresh(); };
act['cl-reject'] = (el) => modal(html`<form data-form="reject" data-id="${el.dataset.id}" class="form"><h3>${t('Arizani rad etish')}</h3><label class="field"><span>${t('Sabab')}</span><input name="reason" required minlength="3" maxlength="300"></label><p class="form-err" hidden></p>
  <div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn danger" type="submit">${t('Rad etish')}</button></div></form>`);
forms.reject = async (form) => { await post(`/api/admin/cleaners/${form.dataset.id}/reject`, { reason: form.elements.reason.value }); closeModal(); toast(t('Bajarildi')); refresh(); };

// ----- Katalog -----
const KINDS = {
  services: { title: 'Xizmatlar', api: 'services', fields: [['slug', 'Slug (lotin)', 'text'], ['name_uz', 'Nomi (uz)', 'text'], ['name_ru', 'Nomi (ru)', 'text'], ['name_en', 'Nomi (en)', 'text'], ['desc_uz', 'Tavsif (uz)', 'text'], ['desc_ru', 'Tavsif (ru)', 'text'], ['desc_en', 'Tavsif (en)', 'text'], ['icon', 'Ikonka (sparkle, shine, brush, box, office)', 'text'],
    ['base_price', 'Asosiy narx', 'number'], ['price_per_room', 'Har bir xona', 'number'], ['price_per_bathroom', 'Har bir hammom', 'number'], ['base_minutes', 'Asosiy daqiqa', 'number'], ['minutes_per_room', 'Xona uchun daqiqa', 'number'], ['minutes_per_bathroom', 'Hammom uchun daqiqa', 'number']] },
  extras: { title: "Qo'shimcha xizmatlar", api: 'extras', fields: [['slug', 'Slug (lotin)', 'text'], ['name_uz', 'Nomi (uz)', 'text'], ['name_ru', 'Nomi (ru)', 'text'], ['name_en', 'Nomi (en)', 'text'], ['price', 'Narx', 'number'], ['minutes', 'Daqiqa', 'number']] },
  areas: { title: 'Tumanlar', api: 'areas', fields: [['slug', 'Slug (lotin)', 'text'], ['name_uz', 'Nomi (uz)', 'text'], ['name_ru', 'Nomi (ru)', 'text'], ['name_en', 'Nomi (en)', 'text'], ['surcharge', "Qo'shimcha to'lov", 'number']] },
};
let catItems = {};
async function catalog({ query }) {
  const kind = KINDS[query.get('k')] ? query.get('k') : 'services';
  const r = await get(`/api/admin/${KINDS[kind].api}`);
  catItems = Object.fromEntries(r.items.map((x) => [x.id, x]));
  return { title: t('Katalog'), html: html`<h1>${t('Katalog')}</h1><div class="tabs">${Object.entries(KINDS).map(([k, v]) => html`<a class="${k === kind ? 'on' : ''}" href="#/admin/catalog?k=${k}">${t(v.title)}</a>`)}</div>
    ${r.items.map((x) => html`<div class="card row-card ${x.is_active ? '' : 'off'}"><div><b>${x.name_uz}</b> <small>/ ${x.name_ru}${x.name_en ? ' / ' + x.name_en : ''}</small><small>${x.slug}${x.base_price != null ? ' · ' + money(x.base_price) : x.price != null ? ' · ' + money(x.price) : x.surcharge != null ? ' · +' + money(x.surcharge) : ''}${x.is_active ? '' : ' · ' + t('o\'chirilgan')}</small></div>
      <button class="btn ghost sm" data-act="cat-edit" data-kind="${kind}" data-id="${x.id}">${t('Tahrirlash')}</button></div>`)}
    <button class="btn" data-act="cat-edit" data-kind="${kind}" data-id="0">+ ${t("Qo'shish")}</button>` };
}
act['cat-edit'] = (el) => {
  const k = KINDS[el.dataset.kind], x = catItems[el.dataset.id] || { is_active: 1, icon: 'sparkle' };
  modal(html`<form data-form="cat" data-kind="${el.dataset.kind}" data-id="${el.dataset.id}" class="form"><h3>${t(k.title)}</h3>
    ${k.fields.map(([n, label, type]) => html`<label class="field"><span>${t(label)}</span><input name="${n}" type="${type}" value="${x[n] ?? (type === 'number' ? 0 : '')}" ${n.startsWith('desc') || n.endsWith('_en') ? '' : 'required'}></label>`)}
    <label class="check"><input type="checkbox" name="is_active" ${x.is_active ? 'checked' : ''}> <span>${t('Faol')}</span></label><p class="form-err" hidden></p>
    <div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn" type="submit">${t('Saqlash')}</button></div></form>`, { wide: true });
};
forms.cat = async (form) => {
  const k = KINDS[form.dataset.kind], body = { is_active: form.elements.is_active.checked };
  for (const [n, , type] of k.fields) body[n] = type === 'number' ? +form.elements[n].value || 0 : form.elements[n].value;
  if (+form.dataset.id) await put(`/api/admin/${k.api}/${form.dataset.id}`, body); else await post(`/api/admin/${k.api}`, body);
  await loadCatalog(true); closeModal(); toast(t('Saqlandi')); refresh();
};

act.rv = async (el) => { await post(`/api/admin/reviews/${el.dataset.id}`, { [el.dataset.k]: el.dataset.v === '1' }); refresh(); };

async function complaints({ query }) {
  const status = query.get('status') || '';
  const r = await get(`/api/admin/complaints${status ? '?status=' + status : ''}`);
  return { title: t('Shikoyatlar'), html: html`<h1>${t('Shikoyatlar')}</h1><div class="tabs">${['', 'open', 'in_review', 'resolved', 'rejected'].map((s) => html`<a class="${s === status ? 'on' : ''}" href="#/admin/complaints${s ? '?status=' + s : ''}">${t({ '': 'Hammasi', open: 'Ochiq', in_review: "Ko'rilmoqda", resolved: 'Hal qilingan', rejected: 'Rad etilgan' }[s])}</a>`)}</div>
    ${r.items.length ? r.items.map((c) => html`<div class="card"><div class="row between wrap"><div><b>${c.author}</b> → ${c.against || '—'} <button type="button" class="link-btn" data-drawer="booking" data-arg="${c.booking_id}">№${c.booking_id}</button> <span class="badge">${t({ open: 'Ochiq', in_review: "Ko'rilmoqda", resolved: 'Hal qilingan', rejected: 'Rad etilgan' }[c.status])}</span><p>${c.reason}</p>${c.resolution ? html`<small class="muted">${t('Qaror')}: ${c.resolution}</small>` : ''}<small>${fmtStamp(c.created_at)}</small></div>
      <button class="btn ghost sm" data-act="cmp-open" data-id="${c.id}">${t('Ko\'rib chiqish')}</button></div></div>`) : empty(t("Shikoyatlar yo'q"))}` };
}
act['cmp-open'] = (el) => modal(html`<form data-form="cmp" data-id="${el.dataset.id}" class="form"><h3>${t('Shikoyatni hal qilish')}</h3>
  <label class="field"><span>${t('Holat')}</span><select name="status"><option value="in_review">${t("Ko'rilmoqda")}</option><option value="resolved">${t('Hal qilindi')}</option><option value="rejected">${t('Rad etildi')}</option></select></label>
  <label class="field"><span>${t('Qaror matni')}</span><textarea name="resolution" maxlength="1000" rows="3"></textarea></label><p class="form-err" hidden></p>
  <div class="row end gap"><button type="button" class="btn ghost" data-act="modal-close">${t('Bekor')}</button><button class="btn" type="submit">${t('Saqlash')}</button></div></form>`);
forms.cmp = async (form) => { const d = formData(form); await post(`/api/admin/complaints/${form.dataset.id}`, { status: d.status, resolution: d.resolution || undefined }); closeModal(); toast(t('Saqlandi')); refresh(); };

async function payments() {
  const r = await get('/api/admin/payments');
  const sum = (st) => r.items.filter((p) => p.status === st).reduce((a, p) => a + p.amount, 0), cnt = (st) => r.items.filter((p) => p.status === st).length;
  const byMethod = Object.entries(r.items.filter((p) => p.status === 'paid').reduce((m, p) => ({ ...m, [p.provider]: (m[p.provider] || 0) + p.amount }), {}));
  return { title: t("To'lovlar"), html: html`<h1>${t("To'lovlar")}</h1>
    <div class="dr-stats sumbar"><div class="dr-stat"><b>${money(sum('paid'))}</b><span>${t("To'langan")} · ${cnt('paid')}</span></div><div class="dr-stat"><b>${money(sum('refunded'))}</b><span>${t('Qaytarilgan')} · ${cnt('refunded')}</span></div>
      ${byMethod.map(([k, v]) => html`<div class="dr-stat"><b>${money(v)}</b><span>${t(PAY[k] || k)}</span></div>`)}</div>
    <label class="tbl-filter">${icon('search', 18)}<input type="search" data-input="tbl-filter" data-target="pay-tbl" placeholder="${t('Jadvaldan qidirish...')}" aria-label="${t('Jadvaldan qidirish...')}"></label>
    <div class="table-wrap"><table class="tbl" id="pay-tbl"><thead><tr><th>№</th><th>${t('Mijoz')}</th><th>${t('Usul')}</th><th>${t('Summa')}</th><th>${t('Holat')}</th><th>${t('Vaqt')}</th></tr></thead><tbody>
    ${r.items.map((p) => html`<tr class="drill-row" tabindex="0" role="button" data-drawer="booking" data-arg="${p.booking_id}"><td>${p.booking_id}</td><td>${p.customer}</td><td>${t(PAY[p.provider] || p.provider)}</td><td>${money(p.amount)}</td><td>${t({ paid: "To'langan", refunded: 'Qaytarilgan' }[p.status] || p.status)}</td><td>${fmtStamp(p.created_at)}</td></tr>`)}</tbody></table></div>` };
}
/** Jadval qatorlarini matn bo'yicha tez saralash (server so'rovisiz). */
inputs['tbl-filter'] = (el) => {
  const q = el.value.trim().toLowerCase();
  document.querySelectorAll(`#${el.dataset.target} tbody tr`).forEach((tr) => { tr.hidden = !!q && !tr.textContent.toLowerCase().includes(q); });
};
async function audit() {
  const r = await get('/api/admin/audit');
  return { title: 'Audit', html: html`<h1>${t('Audit jurnali')}</h1><label class="tbl-filter">${icon('search', 18)}<input type="search" data-input="tbl-filter" data-target="audit-tbl" placeholder="${t('Jadvaldan qidirish...')}" aria-label="${t('Jadvaldan qidirish...')}"></label><div class="table-wrap"><table class="tbl" id="audit-tbl"><thead><tr><th>${t('Vaqt')}</th><th>${t('Kim')}</th><th>${t('Amal')}</th><th>${t('Obyekt')}</th></tr></thead><tbody>
    ${r.items.map((a) => html`<tr><td>${fmtStamp(a.created_at)}</td><td>${a.actor || '—'}</td><td>${a.action}</td><td>${['booking', 'user'].includes(a.target_type) && a.target_id ? html`<button type="button" class="link-btn" data-drawer="${a.target_type}" data-arg="${a.target_id}">${a.target_type} ${a.target_id}</button>` : html`${a.target_type || ''} ${a.target_id ?? ''}`}</td></tr>`)}</tbody></table></div>` };
}
async function messages() {
  const r = await get('/api/admin/messages');
  return { title: t('Xabarlar'), html: html`<h1>${t('Aloqa xabarlari')}</h1>${r.items.length ? r.items.map((m) => html`<div class="card ${m.is_handled ? 'off' : ''}"><div class="row between wrap"><div><b>${m.name}</b> <small>${m.contact}</small><p>${m.message}</p><small>${fmtStamp(m.created_at)}</small></div>
    ${m.is_handled ? '' : html`<button class="btn ghost sm" data-act="msg-done" data-id="${m.id}">✓ ${t("Ko'rib chiqildi")}</button>`}</div></div>`) : empty(t("Xabarlar yo'q"))}` };
}
act['msg-done'] = async (el) => { await post(`/api/admin/messages/${el.dataset.id}/handle`); refresh(); };

async function reviews() {
  const r = await get('/api/admin/reviews');
  return { title: t('Sharhlar'), html: html`<h1>${t('Sharhlar')}</h1>${r.items.length ? r.items.map((x) => html`<div class="card ${x.is_hidden ? 'off' : ''}"><div class="row between wrap"><div><div class="stars">${stars(x.rating)}</div><b>${x.customer}</b> → ${x.cleaner} <button type="button" class="link-btn" data-drawer="booking" data-arg="${x.booking_id}">№${x.booking_id}</button><p>${x.comment || ''}</p></div>
    <div class="row gap"><button class="btn ghost sm" data-act="rv" data-id="${x.id}" data-k="hidden" data-v="${x.is_hidden ? 0 : 1}">${x.is_hidden ? t("Ko'rsatish") : t('Yashirish')}</button>
    ${x.publish_ok ? html`<button class="btn ${x.is_featured ? '' : 'ghost'} sm" data-act="rv" data-id="${x.id}" data-k="featured" data-v="${x.is_featured ? 0 : 1}">★ ${t('Bosh sahifada')}</button>` : ''}</div></div></div>`) : empty(t("Sharhlar yo'q"))}` };
}

export const adminRoutes = [
  { path: '/admin', roles: R, render: dashboard }, { path: '/admin/bookings', roles: R, render: bookings }, { path: '/admin/bookings/:id', roles: R, render: bookingDetail },
  { path: '/admin/users', roles: R, render: users }, { path: '/admin/cleaners', roles: R, render: cleaners }, { path: '/admin/catalog', roles: R, render: catalog },
  { path: '/admin/reviews', roles: R, render: reviews }, { path: '/admin/complaints', roles: R, render: complaints },
  { path: '/admin/payments', roles: R, render: payments }, { path: '/admin/audit', roles: R, render: audit }, { path: '/admin/messages', roles: R, render: messages },
];
