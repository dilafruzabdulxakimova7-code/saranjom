// Bosh sahifa: jonli narx kalkulyatori, xizmatlar, oldin/keyin, FAQ.
import { act, inputs } from './bus.js';
import { debounce, esc, fmtMin, fmtNum, get, html, icon, lang, loadCatalog, loc, money, post, state, stars, t } from './core.js';
import { compare, levelBadge, photo } from './ui.js';

const SERVICE_PHOTO = { standard: 'service-standard', deep: 'service-deep', 'after-renovation': 'service-renovation', 'move-in-out': 'service-move', office: 'service-office' };
export const servicePhoto = (s) => SERVICE_PHOTO[s.slug] || 'service-other';
const LINE = { base: 'Asosiy narx', rooms: 'Xonalar', bathrooms: 'Hammomlar', extra: "Qo'shimcha", area: "Tuman uchun qo'shimcha" };

// ---------- Narx kalkulyatori (server /api/quote bilan hisoblanadi) ----------
const calc = { service_id: null, area_id: null, rooms: 2, bathrooms: 1 };
let cat = null, quote = null;

const calcHtml = () => html`<div class="calc-form">
    <div><span class="calc-label" id="calc-svc-l">${t('Qaysi xizmat kerak?')}</span>
      <div class="chips" role="group" aria-labelledby="calc-svc-l">${cat.services.map((s) => html`<button type="button" class="chip-btn" data-act="calc-service" data-id="${s.id}" aria-pressed="${calc.service_id === s.id}">${loc(s)}</button>`)}</div></div>
    <div class="calc-row">
      ${['rooms', 'bathrooms'].map((f) => html`<div class="calc-field"><span class="calc-label">${t(f === 'rooms' ? 'Xonalar soni' : 'Hammomlar soni')}</span>
        <div class="step2"><button type="button" class="step2-b" data-act="calc-step" data-field="${f}" data-d="-1" aria-label="${t('Kamaytirish')}">−</button><output id="calc-${f}" aria-live="polite">${calc[f]}</output><button type="button" class="step2-b" data-act="calc-step" data-field="${f}" data-d="1" aria-label="${t("Ko'paytirish")}">+</button></div></div>`)}
      <label class="calc-field"><span class="calc-label">${t('Tuman')}</span><select data-input="calc-area">${cat.areas.map((a) => html`<option value="${a.id}" ${a.id === calc.area_id ? 'selected' : ''}>${loc(a)}</option>`)}</select></label>
    </div>
  </div>
  <div class="calc-out" aria-live="polite"><span class="calc-label on">${t('Taxminiy narx')}</span><b class="calc-price" id="calc-price">${quote ? money(quote.total) : '—'}</b>
    <span class="calc-meta" id="calc-time">${quote ? icon('clock', 16) : ''} ${quote ? fmtMin(quote.duration_min) : ''}</span>
    <ul class="calc-lines" id="calc-lines">${quote ? quote.lines.filter((l) => l.code !== 'extra').map((l) => html`<li><span>${t(LINE[l.code])}</span><span>${money(l.amount)}</span></li>`) : ''}</ul>
    <a class="btn lg light block" id="calc-go" href="#/order?service=${calc.service_id}&rooms=${calc.rooms}&baths=${calc.bathrooms}&area=${calc.area_id}">${t('Buyurtma berish')}</a>
    <small class="on">${t("Narx buyurtma berilgach o'zgarmaydi")}</small></div>`;

function syncControls() {
  const wrap = document.getElementById('calc');
  if (!wrap) return;
  wrap.querySelectorAll('[data-act="calc-service"]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.id === calc.service_id)));
  wrap.querySelector('#calc-rooms').textContent = calc.rooms;
  wrap.querySelector('#calc-bathrooms').textContent = calc.bathrooms;
  wrap.querySelector('#calc-go').setAttribute('href', `#/order?service=${calc.service_id}&rooms=${calc.rooms}&baths=${calc.bathrooms}&area=${calc.area_id}`);
}
async function paintCalc() {
  try { quote = await post('/api/quote', { service_id: calc.service_id, area_id: calc.area_id, rooms: calc.rooms, bathrooms: calc.bathrooms, extras: [] }); } catch { quote = null; }
  if (!document.getElementById('calc-price')) return;
  document.getElementById('calc-price').textContent = quote ? money(quote.total) : '—';
  document.getElementById('calc-time').replaceChildren(document.createTextNode(quote ? fmtMin(quote.duration_min) : ''));
  document.getElementById('calc-lines').innerHTML = quote ? quote.lines.filter((l) => l.code !== 'extra').map((l) => html`<li><span>${t(LINE[l.code])}</span><span>${money(l.amount)}</span></li>`.s).join('') : '';
}
const repaint = debounce(paintCalc, 120);
act['calc-service'] = (el) => { calc.service_id = +el.dataset.id; syncControls(); repaint(); };
act['calc-step'] = (el) => {
  const limits = cat.limits || {}, f = el.dataset.field;
  const [lo, hi] = f === 'rooms' ? [limits.min_rooms ?? 1, limits.max_rooms ?? 20] : [limits.min_bathrooms ?? 0, limits.max_bathrooms ?? 10];
  calc[f] = Math.max(lo, Math.min(hi, calc[f] + +el.dataset.d));
  syncControls();
  repaint();
};
inputs['calc-area'] = (el) => { calc.area_id = +el.value; syncControls(); repaint(); };

// ---------- Sahifa ----------
const FAQ = (c, free) => [
  [t('Narx qanday hisoblanadi?'), t("Narx xonalar va hammomlar soni, qo'shimcha xizmatlar va tumanga qarab buyurtma berishdan oldin ko'rinadi. Buyurtma berilgach o'zgarmaydi.")],
  [t("Buyurtmani bekor qilsam nima bo'ladi?"), t("Tozalovchi qabul qilmagan bo'lsa yoki ishga {n} soatdan ko'p vaqt qolgan bo'lsa, bekor qilish bepul. Undan keyin onlayn to'langan summaning 50% qaytariladi.", { n: free })],
  [t('Tozalovchilar qanday tekshiriladi?'), t("Har bir tozalovchi ariza topshiradi, shaxsiy hujjat va fotosurat yuklaydi. Administrator ko'rib chiqib tasdiqlamaguncha u buyurtma ko'rmaydi.")],
  [t("To'lov qanday amalga oshiriladi?"), c.payments.test_card ? t("Naqd pul bilan, ish tugagach tozalovchiga. Demo versiyada sinov kartasi ham bor.") : t("Naqd pul bilan, ish tugagach tozalovchiga topshiriladi.")],
  [t("Ma'lumotlarim xavfsizmi?"), t("Manzil va telefon raqamingiz faqat buyurtmani qabul qilgan tozalovchiga ko'rinadi. Parollar xeshlanadi, barmoq izi yoki yuz (passkey) bilan parolsiz kirish mumkin.")],
  [t('Tozalovchi kelmasa-chi?'), t("Buyurtma holati va chat orqali bog'lanasiz. Muammo bo'lsa shikoyat yozing, administrator ko'rib chiqadi. Hech kim qabul qilmagan buyurtma avtomatik bekor qilinadi.")],
  [t("Tozalovchi bo'lish uchun nima qilish kerak?"), t("Ro'yxatdan o'ting, hujjatlaringizni yuklang va ishlaydigan tumanlaringizni tanlang. Administrator tasdiqlagach takliflarni ko'rasiz.")],
  [t('Qaysi tillarda ishlaydi?'), t("O'zbek, rus va ingliz tillarida. Tilni yuqoridagi menyudan istalgan vaqtda almashtirish mumkin.")],
];

export async function home() {
  const [c, cleaners, tms] = await Promise.all([loadCatalog(), get('/api/public/cleaners'), get('/api/public/testimonials')]);
  cat = c;
  calc.service_id ??= c.services[0]?.id;
  calc.area_id ??= c.areas[0]?.id;
  quote = null;
  try { quote = await post('/api/quote', { service_id: calc.service_id, area_id: calc.area_id, rooms: calc.rooms, bathrooms: calc.bathrooms, extras: [] }); } catch { quote = null; }
  const ct = c.settings.contact, st = c.stats;
  return {
    title: t('Uy tozalash xizmati'),
    html: html`
    <section class="hero2">
      <div class="hero2-copy">
        <span class="eyebrow">${icon('pin', 15)} ${t("Toshkentda uy va ofis tozalash")}</span>
        <h1>${t('Uyingiz toza — vaqtingiz sizga')}</h1>
        <p class="lead">${t("Tekshirilgan tozalovchilar, aniq narx va qulay vaqt. Buyurtmani 2 daqiqada bering — qolganini biz hal qilamiz.")}</p>
        <div class="row gap wrap"><a class="btn lg" href="#/order">${t('Buyurtma berish')}</a><a class="btn ghost lg" href="#/services">${t('Xizmatlar va narxlar')}</a></div>
        <ul class="ticks"><li>${t("Narx oldindan ko'rinadi")}</li><li>${t("Tozalovchi ma'lumotlari tekshiriladi")}</li><li>${t('Har bir buyurtmada tozalovchi bilan chat bor')}</li></ul>
      </div>
      <div class="hero2-visual">
        <div class="hero2-photo" data-tilt="4">${photo('hero-team', t("Ikki xodim yorug' oshxonani tozalamoqda"), { sizes: '(min-width: 900px) 46vw, 100vw', eager: true })}</div>
        <div class="float-card a" aria-hidden="true"><b>${t('Tozalash jarayoni')}</b>
          <ul class="mini-check"><li class="done">${icon('check', 14)} ${t('Oshxona')}</li><li class="done">${icon('check', 14)} ${t('Hammom')}</li><li class="doing"><span class="dot"></span> ${t('Polni yuvish')}</li></ul>
          <span class="bar"><i></i></span></div>
        <div class="float-card b">${st.rating ? html`<b class="big">${st.rating} ★</b><small>${t("o'rtacha baho")}</small>` : html`<b>${icon('shield', 18)}</b><small>${t('Hammasi administrator tekshiruvidan o\'tgan')}</small>`}</div>
      </div>
    </section>

    <section class="calc" id="calc" aria-label="${t('Narxni hisoblang')}">${calcHtml()}</section>

    <section class="statbar" data-reveal>
      <div>${icon('users', 22)}<b data-count="${st.cleaners}">${fmtNum(st.cleaners)}</b><span>${t('tozalovchi')}</span></div>
      <div>${icon('check', 22)}<b data-count="${st.completed}">${fmtNum(st.completed)}</b><span>${t('buyurtma bajarildi')}</span></div>
      <div>${icon('star', 22)}<b ${st.rating ? html`data-count="${st.rating}" data-decimals="1"` : ''}>${st.rating || '—'}</b><span>${t("o'rtacha baho")}</span></div>
      <div>${icon('pin', 22)}<b data-count="${c.areas.length}">${c.areas.length}</b><span>${t('tuman')}</span></div>
    </section>

    <section><div class="sec-head"><h2>${t('Xizmatlar')}</h2><a href="#/services">${t('Hammasi')} →</a></div>
      <div class="grid svc-grid">${c.services.map((s) => html`<a class="svc2" data-reveal data-tilt="6" href="#/order?service=${s.id}">
        <div class="svc2-img">${photo(servicePhoto(s), '', { sizes: '(min-width: 1100px) 22vw, (min-width: 700px) 45vw, 92vw' })}<span class="svc2-ic">${icon('clock', 14)} ${fmtMin(s.base_minutes + s.minutes_per_room + s.minutes_per_bathroom)}</span><span class="svc2-cta">${t('Buyurtma berish')} <span>→</span></span></div>
        <div class="svc2-body"><h3>${loc(s)}</h3><p>${loc(s, 'desc')}</p>
          <div class="svc2-foot"><span class="price">${t('{price}dan', { price: money(s.base_price + s.price_per_room + s.price_per_bathroom) })}</span><span class="go">${icon('back', 18)}</span></div></div></a>`)}</div></section>

    <section class="split" data-reveal>
      <div class="split-copy"><span class="eyebrow">${icon('camera', 15)} ${t('Foto-hisobot')}</span><h2>${t("Natijani o'z ko'zingiz bilan ko'ring")}</h2>
        <p class="lead">${t("Tozalovchi ishdan oldin va keyin suratga oladi, siz esa tozalash ro'yxatining bajarilishini jonli kuzatasiz.")}</p>
        <ul class="feat-list"><li>${icon('image', 20)}<div><b>${t('Oldin va keyin')}</b><span>${t('Har bir buyurtmada surat hisoboti')}</span></div></li>
          <li>${icon('list', 20)}<div><b>${t('Jonli ro\'yxat')}</b><span>${t('Har bir band bajarilgani bilan belgilanadi')}</span></div></li>
          <li>${icon('flag', 20)}<div><b>${t('Kafolat')}</b><span>${t("Natija yoqmasa shikoyat yozing, administrator ko'rib chiqadi")}</span></div></li></ul></div>
      <figure class="split-art">${compare(photo('process-before', '', { sizes: '(min-width: 900px) 46vw, 92vw' }), photo('process-after', '', { sizes: '(min-width: 900px) 46vw, 92vw' }), { before: t('Oldin'), after: t('Keyin'), aria: t('Oldin va keyin suratlarini solishtirish') })}
        <figcaption>${t('Namunaviy suratlar')}</figcaption></figure>
    </section>

    <section id="how"><h2>${t('Qanday ishlaydi')}</h2>
      <ol class="steps2">${[['list', t('Xizmatni tanlang'), t("Xona va hammomlar sonini kiriting — narx darhol hisoblanadi.")], ['calendar', t('Vaqt va manzil'), t("Qulay sana, vaqt va manzilni belgilang.")],
        ['route', t('Tozalovchi keladi'), t("Hududingizdagi tozalovchi buyurtmani qabul qiladi, chatda bog'lanasiz.")], ['star', t('Baholang'), t("Ish tugagach tasdiqlang va baho qoldiring.")]]
        .map(([ic, h, p], i) => html`<li data-reveal><span class="n" aria-hidden="true">${i + 1}</span><span class="ic-bub">${icon(ic, 22)}</span><h3>${h}</h3><p>${p}</p></li>`)}</ol></section>

    <section><h2>${t('Nega SARANJOM?')}</h2>
      <div class="grid feat-grid">${[['tag', t('Aniq narx'), t("Narx buyurtmadan oldin ko'rinadi va keyin o'zgarmaydi")], ['shield', t('Tekshirilgan tozalovchilar'), t("Hujjatlar va fotosurat administrator tomonidan ko'rib chiqiladi")],
        ['chat', t('Chat'), t("Har bir buyurtmada tozalovchi bilan to'g'ridan-to'g'ri yozishasiz")], ['camera', t('Foto-hisobot'), t("Ishdan oldin va keyin suratlar, jonli tozalash ro'yxati")],
        ['key', t('Xavfsiz kirish'), t("Parol yoki barmoq izi/yuz (passkey) bilan kirish")], ['globe', t('Uch tilda'), t("O'zbek, rus va ingliz tillari")]]
        .map(([ic, h, p]) => html`<div class="feat" data-reveal data-tilt="5"><span class="ic-bub">${icon(ic, 22)}</span><h3>${h}</h3><p>${p}</p></div>`)}</div></section>

    ${cleaners.items.length ? html`<section><h2>${t('Bizning tozalovchilar')}</h2><div class="grid cards">${cleaners.items.map((p) => html`<div class="card pro" data-reveal><div class="pro-top"><div class="avatar big">${p.name[0]}</div><div><h3>${p.name}</h3>${levelBadge(p.level)}</div></div>
      <p class="muted">${t('Tajriba')}: ${p.experience_years} ${t('yil')} · ${p.completed} ${t('ish')}</p>${p.rating ? html`<p><span class="stars">${stars(p.rating)}</span> <b>${p.rating}</b> <small class="inl">(${p.rating_count})</small></p>` : ''}${p.bio ? html`<p class="bio">${p.bio}</p>` : ''}</div>`)}</div></section>` : ''}

    ${tms.items.length ? html`<section><h2>${t('Mijozlar fikri')}</h2><div class="grid cards">${tms.items.map((r) => html`<blockquote class="card quote" data-reveal><div class="stars">${stars(r.rating)}</div><p>“${r.comment}”</p><footer>— ${r.name}</footer></blockquote>`)}</div></section>` : ''}

    <section><h2>${t("Ko'p so'raladigan savollar")}</h2>
      <div class="faq">${FAQ(c, c.settings.booking.free_cancel_hours).map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div></section>

    <section class="cta2" data-reveal>
      <div class="cta2-copy"><h2>${t("Tozalovchi bo'lib ishlamoqchimisiz?")}</h2><p>${t("O'z jadvalingiz, o'z hududingiz. Ariza qoldiring — administrator ko'rib chiqadi.")}</p>
        <ul class="ticks light"><li>${t("O'zingiz tanlagan tumanlar va ish vaqti")}</li><li>${t('Daromad va baholar statistikasi')}</li><li>${t('Daraja tizimi: Bronzadan Brilliantgacha')}</li></ul>
        <a class="btn lg light" href="#/register?role=cleaner">${t('Ariza topshirish')}</a></div>
      <div class="cta2-art">${photo('team', '', { sizes: '(min-width: 900px) 30vw, 92vw' })}</div>
    </section>

    <section id="contact" class="contact">
      <div><h2>${t('Aloqa')}</h2><p>${t('Savolingiz bormi? Yozing — tez javob beramiz.')}</p>
        <ul class="contact-list"><li>${icon('phone', 20)}<a href="tel:${esc(ct.phone.replace(/\s/g, ''))}">${ct.phone}</a></li><li>${icon('mail', 20)}<a href="mailto:${esc(ct.email)}">${ct.email}</a></li>
          ${ct.telegram ? html`<li>${icon('chat', 20)}<a href="https://t.me/${esc(ct.telegram)}" target="_blank" rel="noopener">@${ct.telegram}</a></li>` : ''}
          ${ct.instagram ? html`<li>${icon('camera', 20)}<a href="https://instagram.com/${esc(ct.instagram)}" target="_blank" rel="noopener">@${ct.instagram}</a></li>` : ''}
          ${ct[`address_${lang}`] || ct.address_uz ? html`<li>${icon('pin', 20)}<span>${ct[`address_${lang}`] || ct.address_uz}</span></li>` : ''}
          ${ct[`hours_${lang}`] || ct.hours_uz ? html`<li>${icon('clock', 20)}<span>${ct[`hours_${lang}`] || ct.hours_uz}</span></li>` : ''}</ul></div>
      <form data-form="contact" class="card form">
        <label class="field"><span>${t('Ismingiz')}</span><input name="name" required minlength="2" maxlength="80" autocomplete="name"></label>
        <label class="field"><span>${t('Telefon yoki email')}</span><input name="contact" required minlength="3" maxlength="120"></label>
        <label class="field"><span>${t('Xabar')}</span><textarea name="message" required minlength="5" maxlength="1500" rows="4"></textarea></label>
        <p class="form-err" hidden></p><button class="btn" type="submit">${t('Yuborish')}</button>
      </form>
    </section>
    <footer class="foot2"><div><b class="logo-text">SARANJOM</b><small>${t('Uyingiz ozoda. Vaqtingiz o\'zingizniki.')}</small></div>
      <nav aria-label="${t('Aloqa')}"><a href="#/services">${t('Xizmatlar')}</a><a href="#/#how">${t('Qanday ishlaydi')}</a><a href="#/register?role=cleaner">${t('Ariza topshirish')}</a><a href="#/terms">${t('Foydalanish shartlari')}</a><a href="#/privacy">${t('Maxfiylik siyosati')}</a></nav>
      <small>© SARANJOM</small></footer>`,
  };
}
