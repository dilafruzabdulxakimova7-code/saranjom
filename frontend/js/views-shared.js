// Barcha rollar uchun umumiy: bildirishnomalar, chat, profil va xavfsizlik sozlamalari. Umumiy bo'laklar ham shu yerda.
import { act, forms, refresh } from './bus.js';
import { HOME, confirmBox, del, esc, fmtDate, fmtStamp, formData, get, go, html, icon, lang, loc, money, patch, post, raw, setLang, state, statusBadge, t, toast, ApiError } from './core.js';

// ---------- Umumiy bo'laklar ----------
export const EVENTS = {
  created: 'Buyurtma yaratildi', accepted: 'Tozalovchi qabul qildi', released: 'Tozalovchi voz kechdi', started: 'Ish boshlandi', completed: 'Ish yakunlandi',
  confirmed: 'Mijoz tasdiqladi', cancelled: 'Bekor qilindi', cancelled_late: 'Kech bekor qilindi', expired: 'Muddati o\'tdi', assigned: 'Administrator tayinladi', unassigned: 'Tozalovchi olib tashlandi',
};
export const timeline = (events) => html`<ul class="timeline">${events.map((e) => html`<li><b>${t(EVENTS[e.type] || e.type)}</b><small>${fmtStamp(e.created_at)}</small>${e.note ? html`<p>${e.note}</p>` : ''}</li>`)}</ul>`;
export const bookingRow = (b, href, who = '') => html`<a class="card row-card" href="#${href}"><div><b>№${b.id} · ${loc(b, 'service_name')}</b><small>${fmtDate(b.scheduled_at)} · ${loc(b, 'area_name')}</small>${who ? html`<small>${who}</small>` : ''}</div><div class="right">${statusBadge(b.status)}${b.price_total != null ? html`<b>${money(b.price_total)}</b>` : b.price != null ? html`<b>${money(b.price)}</b>` : ''}</div></a>`;
export const empty = (text, cta) => html`<div class="empty"><div class="empty-ic">🫧</div><p>${text}</p>${cta || ''}</div>`;
export const extrasText = (b) => (b.extras || []).map((e) => loc(e)).join(', ');

// ---------- Bildirishnomalar ----------
const NOTIF = {
  offer_new: (p) => t('Yangi taklif: {s}, {w}', { s: lang === 'ru' ? p.service_ru : p.service_uz, w: fmtDate(p.when) }),
  application_new: (p) => t('Yangi tozalovchi arizasi: {name}', p), application_approved: () => t('Arizangiz tasdiqlandi! Takliflarni ko\'rishingiz mumkin'),
  application_rejected: (p) => t('Arizangiz rad etildi: {reason}', p), booking_accepted: (p) => t('№{number} buyurtmani {cleaner} qabul qildi', p),
  booking_released: (p) => t('№{number} buyurtma tozalovchisiz qoldi, yangisi qidirilmoqda', p), booking_cancelled: (p) => t('№{number} buyurtma bekor qilindi', p),
  booking_cancelled_admin: (p) => t('№{number} buyurtmani administrator bekor qildi', p), booking_expired: (p) => t('№{number} buyurtma: tozalovchi topilmadi, bekor qilindi', p),
  work_started: (p) => t('№{number}: tozalash boshlandi', p), work_completed: (p) => t('№{number}: ish yakunlandi. Tasdiqlang va baho bering', p),
  work_confirmed: (p) => t('№{number}: mijoz ishni tasdiqladi', p), review_new: (p) => t('№{number}: yangi sharh — {rating}★', p),
  job_assigned: (p) => t('Sizga №{number} ish tayinlandi', p), job_taken_away: (p) => t('№{number} ish sizdan olindi', p),
  message_new: (p) => t('№{number}: {sender} xabar yozdi', p), complaint_new: (p) => t('№{number} bo\'yicha yangi shikoyat', p),
  complaint_update: (p) => t('№{number} bo\'yicha shikoyat holati: {status}', { number: p.number, status: t({ in_review: "ko'rib chiqilmoqda", resolved: 'hal qilindi', rejected: 'rad etildi' }[p.status] || p.status) }),
  contact_new: (p) => t('Yangi xabar: {name}', p),
};
async function notifications() {
  const r = await get('/api/notifications');
  state.unread = r.unread;
  return { title: t('Bildirishnomalar'), html: html`<div class="row between"><h1>${t('Bildirishnomalar')}</h1>${r.unread ? html`<button class="btn ghost sm" data-act="read-all">${t("Hammasini o'qilgan deb belgilash")}</button>` : ''}</div>
    ${r.items.length ? r.items.map((n) => html`<a class="card notif ${n.is_read ? '' : 'new'}" href="#${n.link.replace(/^\/#/, '') || '/'}" data-act="read-one" data-id="${n.id}"><span>${NOTIF[n.type] ? NOTIF[n.type](n.params) : n.type}</span><small>${fmtStamp(n.created_at)}</small></a>`) : empty(t("Hozircha bildirishnoma yo'q"))}` };
}
act['read-all'] = async () => { await post('/api/notifications/read'); state.unread = 0; refresh(); };
act['read-one'] = async (el) => { try { await post(`/api/notifications/${el.dataset.id}/read`); } catch { /* ahamiyatsiz */ } };

// ---------- Chat ----------
async function chats() {
  const r = await get('/api/chats');
  return { title: t('Xabarlar'), html: html`<h1>${t('Xabarlar')}</h1>${r.items.length ? r.items.map((c) => html`<a class="card row-card" href="#/chat/${c.booking_id}"><div><b>${c.peer}</b><small>№${c.booking_id} · ${loc(c, 'service_name')} · ${fmtDate(c.scheduled_at)}</small><small>${c.last_body || t('Hali xabar yo\'q')}</small></div><div class="right">${c.unread ? html`<span class="dot">${c.unread}</span>` : ''}</div></a>`) : empty(t("Chat tozalovchi buyurtmani qabul qilgandan keyin ochiladi"))}` };
}
let chatTimer = null, lastId = 0;
async function chatRoom({ params }) {
  const id = +params.id;
  const r = await get(`/api/bookings/${id}/messages`);
  lastId = r.items.length ? r.items[r.items.length - 1].id : 0;
  const back = state.user.role === 'customer' ? `/customer/bookings/${id}` : state.user.role === 'cleaner' ? `/cleaner/jobs/${id}` : `/admin/bookings/${id}`;
  return {
    title: t('Chat'),
    html: html`<div class="chat"><div class="row gap"><a class="btn ghost sm" href="#${back}">${icon('back', 16)} ${t('Buyurtma')} №${id}</a></div>
      <div id="msgs" class="msgs">${r.items.map(msgHtml)}</div>
      ${r.open ? html`<form data-form="send" data-id="${id}" class="send"><input name="body" maxlength="2000" required autocomplete="off" placeholder="${t('Xabar yozing...')}"><button class="btn" type="submit" aria-label="${t('Yuborish')}">➤</button></form>` : html`<p class="muted center">${t('Bu buyurtmada chat yopilgan')}</p>`}</div>`,
    mount: (root) => {
      const box = root.querySelector('#msgs'); box.scrollTop = box.scrollHeight;
      clearInterval(chatTimer);
      chatTimer = setInterval(async () => {
        if (!document.getElementById('msgs')) return clearInterval(chatTimer);
        if (document.hidden) return;
        try { const n = await get(`/api/bookings/${id}/messages?after=${lastId}`); if (n.items.length) { lastId = n.items[n.items.length - 1].id; box.insertAdjacentHTML('beforeend', n.items.map(msgHtml).map((x) => x.s).join('')); box.scrollTop = box.scrollHeight; } } catch { /* keyingi urinish */ }
      }, 4000);
    },
  };
}
const msgHtml = (m) => html`<div class="msg ${m.mine ? 'mine' : ''}"><small>${m.mine ? '' : m.sender + ' · '}${fmtStamp(m.created_at).slice(-5)}</small><p>${m.body}</p></div>`;
forms.send = async (form) => {
  const body = form.elements.body.value.trim();
  if (!body) return;
  const cid = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, '').slice(0, 32);
  const r = await post(`/api/bookings/${form.dataset.id}/messages`, { body, client_id: cid });
  form.reset();
  const box = document.getElementById('msgs');
  const n = await get(`/api/bookings/${form.dataset.id}/messages?after=${lastId}`);
  if (n.items.length) { lastId = n.items[n.items.length - 1].id; box.insertAdjacentHTML('beforeend', n.items.map(msgHtml).map((x) => x.s).join('')); box.scrollTop = box.scrollHeight; }
  return r;
};

// ---------- Profil va sozlamalar ----------
async function account() {
  const [sess] = await Promise.all([get('/api/account/sessions')]);
  const u = state.user;
  return {
    title: t('Profil'),
    html: html`<h1>${t('Profil va xavfsizlik')}</h1>
    <div class="grid two-col">
    <form data-form="profile" class="card form"><h3>${t("Shaxsiy ma'lumotlar")}</h3>
      <label class="field"><span>${t('Ism va familiya')}</span><input name="full_name" value="${u.full_name}" required minlength="2" maxlength="80"></label>
      <label class="field"><span>Email</span><input value="${u.email}" disabled></label>
      <label class="field"><span>${t('Telefon')}</span><input name="phone" value="${u.phone || ''}" placeholder="+998 90 123 45 67"></label>
      <label class="field"><span>${t('Til')}</span><select name="lang"><option value="uz" ${lang === 'uz' ? 'selected' : ''}>O'zbekcha</option><option value="ru" ${lang === 'ru' ? 'selected' : ''}>Русский</option></select></label>
      <p class="form-err" hidden></p><button class="btn" type="submit">${t('Saqlash')}</button></form>
    <form data-form="password" class="card form"><h3>${t("Parolni o'zgartirish")}</h3>
      <label class="field"><span>${t('Joriy parol')}</span><input name="current" type="password" required autocomplete="current-password"></label>
      <label class="field"><span>${t('Yangi parol')}</span><input name="new" type="password" required minlength="8" autocomplete="new-password"><small class="hint">${t('Kamida 8 ta belgi: katta harf, kichik harf va raqam')}</small></label>
      <p class="form-err" hidden></p><button class="btn" type="submit">${t("O'zgartirish")}</button></form></div>
    <button class="btn ghost block hide-l" data-act="logout">${icon('out', 18)} ${t('Chiqish')}</button>
    <div class="card"><div class="row between"><h3>${t('Faol qurilmalar')}</h3><button class="btn ghost sm" data-act="logout-all">${t('Boshqa qurilmalardan chiqish')}</button></div>
      ${sess.items.map((s) => html`<div class="row between sess"><div><b>${s.current ? t('Shu qurilma') : (s.user_agent || '').slice(0, 60) || t('Qurilma')}</b><small>${s.ip} · ${fmtStamp(s.last_seen)}</small></div>${s.current ? '' : html`<button class="btn ghost sm" data-act="revoke" data-id="${s.id}">${t('Chiqarish')}</button>`}</div>`)}</div>
    ${u.is_demo ? '' : html`<form data-form="delete-account" class="card form danger-zone"><h3>${t("Akkauntni o'chirish")}</h3><p class="muted">${t("Shaxsiy ma'lumotlar o'chiriladi, buyurtmalar tarixi anonim saqlanadi. Bu amalni qaytarib bo'lmaydi.")}</p>
      <label class="field"><span>${t('Parolni tasdiqlang')}</span><input name="password" type="password" required></label><p class="form-err" hidden></p><button class="btn danger" type="submit">${t("Akkauntni o'chirish")}</button></form>`}`,
  };
}
forms.profile = async (form) => {
  const d = formData(form);
  const r = await patch('/api/account/profile', { full_name: d.full_name, phone: d.phone, lang: d.lang });
  state.user = r.user; setLang(d.lang); toast(t('Saqlandi')); refresh();
};
forms.password = async (form) => { await post('/api/account/password', formData(form)); form.reset(); toast(t("Parol o'zgartirildi")); };
forms['delete-account'] = async (form) => {
  if (!(await confirmBox(t("Akkaunt butunlay o'chiriladi. Davom etasizmi?"), "O'chirish"))) return;
  await post('/api/account/delete', formData(form)); state.user = null; toast(t("Akkaunt o'chirildi")); go('/'); refresh();
};
act['logout-all'] = async () => { await post('/api/account/sessions/logout-all'); toast(t('Bajarildi')); refresh(); };
act.revoke = async (el) => { await del(`/api/account/sessions/${el.dataset.id}`); refresh(); };

export const sharedRoutes = [
  { path: '/notifications', roles: ['customer', 'cleaner', 'admin'], render: notifications },
  { path: '/chat', roles: ['customer', 'cleaner', 'admin'], render: chats },
  { path: '/chat/:id', roles: ['customer', 'cleaner', 'admin'], render: chatRoom },
  { path: '/account', roles: ['customer', 'cleaner', 'admin'], render: account },
];
