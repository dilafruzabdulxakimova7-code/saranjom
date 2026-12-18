// Barcha rollar uchun umumiy: bildirishnomalar, chat, profil va xavfsizlik sozlamalari. Umumiy bo'laklar ham shu yerda.
import { act, forms, inputs, refresh } from './bus.js';
import { LANGS, HOME, confirmBox, del, esc, fmtDate, fmtStamp, formData, get, go, html, icon, lang, loc, money, patch, post, raw, setLang, state, statusBadge, t, toast, ApiError } from './core.js';
import { createPasskey, passkeyError, passkeySupported } from './passkey.js';
import { installCard } from './pwa.js';

// ---------- Umumiy bo'laklar ----------
export const DOC_LABELS = { id_card: 'Shaxsni tasdiqlovchi hujjat', photo: 'Fotosurat', reference: 'Tavsiyanoma' };
/** Har rol o'z rangida: mijoz — zumrad, tozalovchi — dengiz, administrator — to'q ko'k. */
export const banner = (role, title, sub, actions = '') => html`<section class="banner ${role}"><div><h1>${title}</h1><p>${sub}</p></div><div class="banner-actions">${actions}</div></section>`;

export const favButton = (service, on) => html`<button type="button" class="icon-btn fav ${on ? 'on' : ''}" data-act="fav" data-id="${service.id}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${t('Sevimli')}: ${loc(service)}">${on ? '♥' : '♡'}</button>`;
act.fav = async (el) => {
  const r = await post(`/api/favorites/${el.dataset.id}`);
  el.classList.toggle('on', r.favorite);
  el.setAttribute('aria-pressed', String(r.favorite));
  el.textContent = r.favorite ? '♥' : '♡';
  toast(r.favorite ? t("Sevimlilarga qo'shildi") : t('Sevimlilardan olib tashlandi'));
};

// ---------- Parol maydoni ----------
export const pwInput = (name, autocomplete, { min, meter } = {}) => html`<span class="pw"><input name="${name}" type="password" required autocomplete="${autocomplete}" ${min ? raw('minlength="8"') : ''} ${meter ? raw('data-input="pw-meter"') : ''}><button type="button" class="pw-toggle" data-act="pw-toggle" aria-pressed="false" aria-label="${t("Parolni ko'rsatish")}">${icon('eye')}</button></span>`;
act['pw-toggle'] = (el) => {
  const input = el.previousElementSibling;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  el.setAttribute('aria-pressed', String(show));
  el.innerHTML = String(icon(show ? 'eye-off' : 'eye').s);
};
const PW_RULES = [['len', (v) => v.length >= 8, 'Kamida 8 ta belgi'], ['upper', (v) => /[A-ZА-Я]/.test(v), 'Katta harf'], ['lower', (v) => /[a-zа-я]/.test(v), 'Kichik harf'], ['digit', (v) => /\d/.test(v), 'Raqam']];
export const pwRules = () => html`<ul class="pw-rules" aria-label="${t('Parol talablari')}">${PW_RULES.map(([key, , label]) => html`<li data-rule="${key}">${t(label)}</li>`)}</ul>`;
inputs['pw-meter'] = (el) => {
  const box = el.closest('form').querySelector('.pw-rules');
  if (box) PW_RULES.forEach(([key, ok]) => box.querySelector(`[data-rule="${key}"]`).classList.toggle('ok', ok(el.value)));
};
/** Ikki parol maydoni bir xil bo'lmasa, xato ikkinchi maydon tagida chiqadi. */
export function samePassword(value, again, field) {
  if (value !== again) { const msg = t('Parollar bir xil emas'); throw new ApiError(msg, 422, [{ field, msg }]); }
}
const deviceName = (ua = '') => {
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return [browser, os].filter(Boolean).join(' · ');
};

// ---------- Passkey ----------
const passkeyCard = (items) => html`<div class="card"><h3>${t('Passkey va biometriya')}</h3>
  <p class="muted">${t("Barmoq izi, yuz yoki PIN bilan parolsiz kiring. Biometrik ma'lumot qurilmangizdan chiqmaydi — saytga faqat tasdiq keladi.")}</p>
  ${items.map((k) => html`<div class="row between wrap sess"><div><b>${k.name}</b><small>${t("Qo'shilgan")}: ${fmtStamp(k.created_at)}${k.last_used_at ? ` · ${t('Oxirgi kirish')}: ${fmtStamp(k.last_used_at)}` : ''}${k.backed_up ? ` · ${t('qurilmalar orasida sinxronlanadi')}` : ''}</small></div>
    <button type="button" class="btn ghost sm danger-t" data-act="passkey-delete" data-id="${k.id}">${t("O'chirish")}</button></div>`)}
  ${passkeySupported() ? html`<form data-form="passkey" class="form"><label class="field"><span>${t('Qurilma nomi')}</span><input name="name" maxlength="60" value="${deviceName(navigator.userAgent)}"></label>
      <label class="field"><span>${t('Joriy parol')}</span>${pwInput('password', 'current-password')}</label><p class="form-err" role="alert" hidden></p>
      <button class="btn" type="submit">${icon('key')} ${t("Bu qurilmani qo'shish")}</button></form>`
    : html`<p class="warn-box">${t("Bu brauzer yoki manzil passkey'ni qo'llamaydi (HTTPS kerak).")}</p>`}</div>`;
forms.passkey = async (form) => {
  const start = await post('/api/account/passkeys/options', { password: form.elements.password.value });
  let credential;
  try { credential = await createPasskey(start.options); }
  catch (e) { toast(passkeyError(e), 'bad'); return; }
  await post('/api/account/passkeys', { challenge_id: start.challenge_id, credential, name: form.elements.name.value.trim() || 'Passkey' });
  toast(t("Passkey qo'shildi"));
  refresh();
};
act['passkey-delete'] = async (el) => {
  if (!(await confirmBox(t("Passkey o'chirilsinmi? Bu qurilmadan parol bilan kirishga to'g'ri keladi."), "O'chirish"))) return;
  await del(`/api/account/passkeys/${el.dataset.id}`);
  refresh();
};

export const EVENTS = {
  created: 'Buyurtma yaratildi', accepted: 'Tozalovchi qabul qildi', released: 'Tozalovchi voz kechdi', started: 'Ish boshlandi', completed: 'Ish yakunlandi',
  confirmed: 'Mijoz tasdiqladi', cancelled: 'Bekor qilindi', cancelled_late: 'Kech bekor qilindi', expired: 'Muddati o\'tdi', assigned: 'Administrator tayinladi', unassigned: 'Tozalovchi olib tashlandi',
};
export const timeline = (events) => html`<ul class="timeline">${events.map((e) => html`<li><b>${t(EVENTS[e.type] || e.type)}</b><small>${fmtStamp(e.created_at)}</small>${e.note ? html`<p>${e.note}</p>` : ''}</li>`)}</ul>`;
export const bookingRow = (b, href, who = '') => html`<a class="card row-card" href="#${href}"><div><b>№${b.id} · ${loc(b, 'service_name')}</b><small>${fmtDate(b.scheduled_at)} · ${loc(b, 'area_name')}</small>${who ? html`<small>${who}</small>` : ''}${b.status === 'in_progress' && b.progress?.total ? html`<span class="mini-bar" role="img" aria-label="${b.progress.done}/${b.progress.total}"><i style="width:${Math.round((b.progress.done / b.progress.total) * 100)}%"></i></span>` : ''}</div><div class="right">${statusBadge(b.status)}${b.price_total != null ? html`<b>${money(b.price_total)}</b>` : b.price != null ? html`<b>${money(b.price)}</b>` : ''}</div></a>`;
export const empty = (text, cta) => html`<div class="empty"><div class="empty-ic">🫧</div><p>${text}</p>${cta || ''}</div>`;
export const extrasText = (b) => (b.extras || []).map((e) => loc(e)).join(', ');

// ---------- Bildirishnomalar ----------
const NOTIF = {
  offer_new: (p) => t('Yangi taklif: {s}, {w}', { s: p[`service_${lang}`] || p.service_uz, w: fmtDate(p.when) }),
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
  const [sess, keys] = await Promise.all([get('/api/account/sessions'), get('/api/account/passkeys')]);
  const u = state.user;
  return {
    title: t('Profil'),
    html: html`<h1>${t('Profil va xavfsizlik')}</h1>
    <div class="grid two-col">
    <form data-form="profile" class="card form"><h3>${t("Shaxsiy ma'lumotlar")}</h3>
      <label class="field"><span>${t('Ism va familiya')}</span><input name="full_name" value="${u.full_name}" required minlength="2" maxlength="80"></label>
      <label class="field"><span>Email</span><input value="${u.email}" disabled></label>
      <label class="field"><span>${t('Telefon')}</span><input name="phone" value="${u.phone || ''}" placeholder="+998 90 123 45 67"></label>
      <label class="field"><span>${t('Til')}</span><select name="lang">${Object.entries(LANGS).map(([k, v]) => html`<option value="${k}" ${lang === k ? 'selected' : ''}>${v}</option>`)}</select></label>
      <p class="form-err" hidden></p><button class="btn" type="submit">${t('Saqlash')}</button></form>
    ${passkeyCard(keys.items)}
    ${installCard()}
    <form data-form="password" class="card form"><h3>${t("Parolni o'zgartirish")}</h3>
      <label class="field"><span>${t('Joriy parol')}</span>${pwInput('current', 'current-password')}</label>
      <label class="field"><span>${t('Yangi parol')}</span>${pwInput('new', 'new-password', { min: true, meter: true })}</label>${pwRules()}
      <label class="field"><span>${t('Parolni takrorlang')}</span>${pwInput('new2', 'new-password')}</label>
      <p class="form-err" hidden></p><button class="btn" type="submit">${t("O'zgartirish")}</button></form></div>
    <div class="card"><h3>${t("Ko'rinish")}</h3><div class="seg" role="radiogroup" aria-label="${t('Mavzu')}">
      ${[['system', t("Tizim bo'yicha")], ['light', t("Yorug'")], ['dark', t("Qorong'i")]].map(([v, label]) => html`<label><input type="radio" name="theme" value="${v}" data-change="theme-choice" ${window.sjTheme.get() === v ? 'checked' : ''}><span>${label}</span></label>`)}</div></div>
    <button class="btn ghost block hide-l" data-act="logout">${icon('out', 18)} ${t('Chiqish')}</button>
    <div class="card"><div class="row between"><h3>${t('Faol qurilmalar')}</h3><button class="btn ghost sm" data-act="logout-all">${t('Boshqa qurilmalardan chiqish')}</button></div>
      ${sess.items.map((s) => html`<div class="row between sess"><div><b>${s.current ? t('Shu qurilma') : deviceName(s.user_agent) || t('Qurilma')}</b><small>${s.ip} · ${fmtStamp(s.last_seen)}</small></div>${s.current ? '' : html`<button class="btn ghost sm" data-act="revoke" data-id="${s.id}">${t('Chiqarish')}</button>`}</div>`)}</div>
    ${u.is_demo ? '' : html`<form data-form="delete-account" class="card form danger-zone"><h3>${t("Akkauntni o'chirish")}</h3><p class="muted">${t("Shaxsiy ma'lumotlar o'chiriladi, buyurtmalar tarixi anonim saqlanadi. Bu amalni qaytarib bo'lmaydi.")}</p>
      <label class="field"><span>${t('Parolni tasdiqlang')}</span>${pwInput('password', 'current-password')}</label><p class="form-err" hidden></p><button class="btn danger" type="submit">${t("Akkauntni o'chirish")}</button></form>`}`,
  };
}
inputs['theme-choice'] = (el) => { window.sjTheme.set(el.value); refresh(); };
forms.profile = async (form) => {
  const d = formData(form);
  const r = await patch('/api/account/profile', { full_name: d.full_name, phone: d.phone, lang: d.lang });
  state.user = r.user; setLang(d.lang); toast(t('Saqlandi')); refresh();
};
forms.password = async (form) => {
  const d = formData(form);
  samePassword(d.new, d.new2, 'new2');
  await post('/api/account/password', { current: d.current, new: d.new });
  form.reset();
  form.querySelectorAll('.pw-rules li').forEach((li) => li.classList.remove('ok'));
  toast(t("Parol o'zgartirildi"));
};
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
