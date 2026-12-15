// The demo world, as data only: who exists and what happened. Nothing here talks to a server.
// Everything is invented. Names carry "(demo)", mail goes to example.com and +99800 is not a real
// operator code, so none of it can reach or be mistaken for a real person.
import { createHash } from 'node:crypto';
import { demoPasswords } from './mode.mjs';

/** One password per role: the published ones for a local database, private ones for the hosted demo (mode.mjs). */
export const PASSWORDS = demoPasswords();

export const MAIN = { admin: 'admin.demo@example.com', customer: 'mijoz.demo@example.com', cleaner: 'tozalovchi.demo@example.com' };

const person = (key, role, name, email, n) => ({ key, role, name: `${name} (demo)`, email, phone: `+998000000${String(n).padStart(3, '0')}`, password: PASSWORDS[role] });

export const ACCOUNTS = [
  person('admin', 'admin', 'Aziz Rahimov', MAIN.admin, 1),
  person('mijoz', 'customer', 'Dilnoza Karimova', MAIN.customer, 11),
  person('mijoz2', 'customer', 'Jasur Aliyev', 'mijoz2.demo@example.com', 12),
  person('mijoz3', 'customer', 'Nodira Yusupova', 'mijoz3.demo@example.com', 13),
  person('mijoz4', 'customer', 'Bekzod Sodiqov', 'mijoz4.demo@example.com', 14),
  person('mijoz5', 'customer', 'Gulnora Saidova', 'mijoz5.demo@example.com', 15),
  person('mijoz6', 'customer', 'Otabek Nazarov', 'mijoz6.demo@example.com', 16),
  person('toza', 'cleaner', 'Malika Tosheva', MAIN.cleaner, 21),
  person('toza2', 'cleaner', 'Sardor Umarov', 'tozalovchi2.demo@example.com', 22),
  person('toza3', 'cleaner', 'Zilola Ergasheva', 'tozalovchi3.demo@example.com', 23),
  person('toza4', 'cleaner', 'Rustam Qodirov', 'tozalovchi4.demo@example.com', 24),
  person('toza5', 'cleaner', 'Feruza Abdullayeva', 'tozalovchi5.demo@example.com', 25),
  person('toza6', 'cleaner', 'Shahlo Mirzayeva', 'tozalovchi6.demo@example.com', 26),
  // People who asked to work here: still customers until an admin approves them.
  person('nomzod1', 'customer', 'Kamola Ismoilova', 'nomzod1.demo@example.com', 31),
  person('nomzod2', 'customer', 'Akmal Tursunov', 'nomzod2.demo@example.com', 32),
  person('nomzod3', 'customer', 'Sevara Holiqova', 'nomzod3.demo@example.com', 33),
];

const MON_SAT = [1, 2, 3, 4, 5, 6];
const MON_FRI = [1, 2, 3, 4, 5];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

// An empty `services` list means every service.
export const CLEANERS = [
  { key: 'toza', experienceYears: 4, bio: 'Kvartira tozalashda 4 yillik tajriba. Oshxona va hammomga alohida e’tibor beraman.', areas: ['yunusobod', 'mirzo-ulugbek', 'mirobod', 'chilonzor'], services: ['standard', 'deep', 'move-in-out', 'after-renovation'], weekdays: MON_SAT, from: '09:00', to: '19:00', showPublicly: true },
  { key: 'toza2', experienceYears: 6, bio: 'Bosh tozalash va ta’mirdan keyingi ishlar bo‘yicha tajribam bor.', areas: ['chilonzor', 'uchtepa', 'olmazor', 'yakkasaroy'], services: [], weekdays: MON_FRI, from: '08:00', to: '18:00', showPublicly: true },
  { key: 'toza3', experienceYears: 3, bio: 'Ofis va uylarni tartibli, o‘z vaqtida tozalayman.', areas: ['mirzo-ulugbek', 'yashnobod', 'mirobod'], services: ['standard', 'deep', 'office'], weekdays: MON_SAT, from: '09:00', to: '18:00', showPublicly: true },
  { key: 'toza4', experienceYears: 8, bio: 'Qurilish changi va katta hajmdagi ishlar bilan shug‘ullanaman.', areas: ['sergeli', 'yangihayot', 'bektemir', 'chilonzor'], services: [], weekdays: MON_SAT, from: '08:00', to: '19:00', showPublicly: false },
  { key: 'toza5', experienceYears: 2, bio: 'Ko‘chib o‘tishdan oldin va keyin uyni to‘liq tayyorlab beraman.', areas: ['yakkasaroy', 'shayxontohur', 'mirobod', 'yunusobod'], services: ['standard', 'deep', 'move-in-out'], weekdays: EVERY_DAY, from: '09:00', to: '18:00', showPublicly: true },
  { key: 'toza6', experienceYears: 1, bio: 'Kundalik va ofis tozalash. Kechki vaqtda ham ishlayman.', areas: ['olmazor', 'shayxontohur', 'yunusobod'], services: ['standard', 'office'], weekdays: MON_SAT, from: '10:00', to: '20:00', showPublicly: false },
];

export const APPLICATIONS = [
  { key: 'nomzod1', experienceYears: 2, about: 'Mehmonxonada xonalarni tozalash bo‘yicha ikki yil ishlaganman.', areas: ['yunusobod', 'shayxontohur'] },
  { key: 'nomzod2', experienceYears: 5, about: 'Ofis binolarida tozalovchi bo‘lib ishlaganman, ish jadvalim moslashuvchan.', areas: ['sergeli', 'bektemir'] },
  { key: 'nomzod3', experienceYears: 0, about: 'Tajribam yo‘q, lekin o‘rganishga tayyorman.', areas: ['uchtepa'], reject: 'Hozircha tajribali xodimlar qabul qilinmoqda. Keyinroq qayta ariza bering.' },
];

// Generated sample pages that say "DEMO" in large letters; see art.mjs.
export const DOCUMENTS = [
  { owner: 'toza', kind: 'identity', title: 'Shaxsni tasdiqlovchi hujjat', approve: true },
  { owner: 'toza', kind: 'certificate', title: 'Kasbiy sertifikat', approve: true },
  { owner: 'toza2', kind: 'identity', title: 'Shaxsni tasdiqlovchi hujjat', approve: true },
  { owner: 'nomzod2', kind: 'identity', title: 'Nomzod hujjati', approve: false },
];

const address = (customer, label, area, street, apartment = null, notes = null) => ({ customer, label, area, street, apartment, notes });

// "Namuna" means "sample": none of these streets exists.
export const ADDRESSES = [
  address('mijoz', 'Uy', 'yunusobod', 'Namuna ko‘chasi, 12-uy', '45', 'Domofon ishlamaydi, qo‘ng‘iroq qiling'),
  address('mijoz', 'Ish', 'mirobod', 'Namuna shoh ko‘chasi, 100-uy', '3'),
  address('mijoz', 'Ota-onam', 'chilonzor', 'Namuna mavzesi, 7-uy', '18'),
  address('mijoz2', 'Uy', 'chilonzor', 'Sinov ko‘chasi, 4-uy', '9'),
  address('mijoz3', 'Uy', 'mirzo-ulugbek', 'Sinov ko‘chasi, 21-uy', '60'),
  address('mijoz4', 'Uy', 'sergeli', 'Namuna tor ko‘chasi, 5-uy'),
  address('mijoz5', 'Uy', 'yakkasaroy', 'Namuna xiyoboni, 16-uy', '27'),
  address('mijoz6', 'Uy', 'olmazor', 'Sinov mavzesi, 2-uy', '11'),
  address('mijoz6', 'Ofis', 'shayxontohur', 'Namuna savdo markazi, 2-qavat', '204'),
];

const review = (rating, comment, { consent = false, featured = false } = {}) => ({ rating, comment, consent, featured });

// `at`: days from today and Tashkent time, or `hours` from the moment the seed runs.
// `lead`: how many days before the visit the order was placed.
// States: new (nobody assigned), offered (assigned, not yet accepted), accepted, ready (accepted and
// startable now), in_progress, completed, cancelled.
const order = (key, customer, address_, cleaner, state, at, rest) => ({ key, customer, address: address_, cleaner, state, at, lead: 2, rooms: 2, bathrooms: 1, extras: [], payment: 'cash', paid: false, service: 'standard', ...rest });

export const ORDERS = [
  // The main customer: every stage.
  order('m01', 'mijoz', 'Uy', 'toza', 'completed', { day: -75, time: '10:00' }, { extras: ['windows'], payment: 'test_card', paid: true, confirmed: true, review: review(5, 'Juda toza va tez bajarildi. Derazalar yaltirab qoldi.', { consent: true, featured: true }) }),
  order('m02', 'mijoz', 'Uy', 'toza', 'completed', { day: -48, time: '09:00' }, { service: 'deep', rooms: 3, extras: ['oven', 'fridge'], lead: 4, confirmed: true, review: review(4, 'Yaxshi ishlandi, duxovka ham toza.', { consent: true }) }),
  order('m03', 'mijoz', 'Ota-onam', 'toza2', 'completed', { day: -33, time: '14:00' }, {
    confirmed: true,
    review: review(5, 'Ota-onam juda mamnun bo‘lishdi.'),
    complaint: { subject: 'Oyna yuzasida dog‘ qoldi', body: 'Mehmonxona oynasining pastki qismida dog‘ qolgan.', answer: { status: 'resolved', response: 'Kechirasiz. Keyingi buyurtmangizda oynani bepul qayta tozalaymiz.' } },
  }),
  order('m04', 'mijoz', 'Uy', 'toza', 'completed', { day: -12, time: '11:00' }, { payment: 'test_card', paid: true, confirmed: true, review: review(5, 'Vaqtida keldi, hamma narsa joy-joyida. Rahmat!', { consent: true, featured: true }) }),
  order('m05', 'mijoz', 'Uy', 'toza5', 'completed', { day: -5, time: '10:00' }, {
    service: 'deep', rooms: 3,
    chat: [['customer', 'Assalomu alaykum! Hammomga ko‘proq e’tibor bering, iltimos.'], ['cleaner', 'Va alaykum assalom. Albatta, shunday qilaman.']],
  }),
  order('m06', 'mijoz', 'Ish', 'toza', 'completed', { day: -3, time: '15:00' }, {
    payment: 'test_card', paid: true,
    chat: [['cleaner', 'Ofisga kirish uchun ruxsatnoma kerakmi?'], ['customer', 'Yo‘q, qo‘riqchiga ismimni aytsangiz kifoya.']],
    complaint: { subject: 'Stol ostida chang qolgan', body: 'Ikkinchi xonadagi stollarning ostida chang qolib ketgan.' },
  }),
  order('m07', 'mijoz', 'Uy', null, 'cancelled', { day: -20, time: '12:00' }, { cancel: { by: 'customer', reason: 'Rejalarim o‘zgardi' } }),
  order('m08', 'mijoz', 'Ota-onam', 'toza2', 'in_progress', { hours: -1 }, {
    service: 'deep', rooms: 3,
    chat: [['customer', 'Kalit qo‘shnida, 19-xonadon.'], ['cleaner', 'Rahmat, kalitni oldim va ishni boshladim.']],
  }),
  order('m09', 'mijoz', 'Uy', 'toza', 'ready', { hours: 0 }, {
    payment: 'test_card', extras: ['balcony'], note: 'Balkonga alohida e’tibor bering.',
    chat: [['customer', 'Salom! Bugun kelishingizni kutyapman.'], ['cleaner', 'Salom! Yo‘ldaman, tez orada yetib boraman.'], ['customer', 'Yaxshi, 45-xonadon.']],
  }),
  order('m10', 'mijoz', 'Ish', 'toza3', 'accepted', { day: 4, time: '10:00' }, { service: 'office', rooms: 4, payment: 'test_card', paid: true }),
  order('m11', 'mijoz', 'Uy', 'toza', 'offered', { day: 2, time: '14:00' }, {}),
  order('m12', 'mijoz', 'Ish', null, 'new', { day: 6, time: '11:00' }, { note: 'Ish vaqtidan keyin kelish mumkin.' }),

  // Other customers.
  order('o13', 'mijoz2', 'Uy', 'toza', 'completed', { day: -62, time: '09:00' }, { confirmed: true, review: review(5, 'Har doimgidek a’lo darajada.', { consent: true, featured: true }) }),
  order('o14', 'mijoz3', 'Uy', 'toza', 'completed', { day: -27, time: '10:00' }, { service: 'deep', rooms: 4, bathrooms: 2, payment: 'test_card', paid: true, confirmed: true, review: review(4, 'Sifatli, faqat biroz uzoqroq davom etdi.') }),
  order('o15', 'mijoz3', 'Uy', 'toza', 'completed', { day: -9, time: '10:00' }, { rooms: 3, confirmed: true, review: review(5, 'Uy yangidek bo‘ldi.', { consent: true }) }),
  order('o16', 'mijoz5', 'Uy', 'toza5', 'completed', { day: -55, time: '09:00' }, { service: 'deep', confirmed: true, review: review(4, 'Xursandman, yana buyurtma beraman.') }),
  order('o17', 'mijoz4', 'Uy', 'toza4', 'completed', { day: -40, time: '09:00' }, { service: 'after-renovation', rooms: 3, extras: ['windows'], payment: 'test_card', paid: true, lead: 6, confirmed: true, review: review(5, 'Ta’mirdan qolgan changdan asar ham qolmadi.', { consent: true, featured: true }) }),
  order('o18', 'mijoz6', 'Uy', 'toza6', 'completed', { day: -18, time: '10:00' }, {
    confirmed: true,
    review: review(3, 'Biroz kechikdi, lekin ish sifati yaxshi.'),
    complaint: { subject: 'Belgilangan vaqtdan kech keldi', body: 'Tozalovchi kelishilgan vaqtdan qirq daqiqa kech keldi.', answer: { status: 'in_review', response: 'Murojaatingizni qabul qildik, tekshiryapmiz.' } },
  }),
  order('o19', 'mijoz6', 'Ofis', 'toza6', 'completed', { day: -8, time: '18:00' }, { service: 'office', rooms: 3, payment: 'test_card', paid: true, review: review(5, 'Ofisimiz ertalab tayyor edi.') }),
  order('o20', 'mijoz2', 'Uy', 'toza', 'accepted', { day: 3, time: '10:00' }, {
    service: 'deep', payment: 'test_card', paid: true,
    chat: [['customer', 'Soat 10 da uyda bo‘laman.'], ['cleaner', 'Kelishdik, o‘z vaqtida boraman.']],
  }),
  order('o21', 'mijoz3', 'Uy', 'toza', 'cancelled', { day: -14, time: '09:00' }, { payment: 'test_card', paid: true, lead: 4, cancel: { by: 'customer', reason: 'Uyda bo‘lolmayman', afterAccept: true } }),
  order('o22', 'mijoz4', 'Uy', 'toza4', 'accepted', { day: 3, time: '09:00' }, { service: 'move-in-out', rooms: 3 }),
  order('o23', 'mijoz5', 'Uy', null, 'cancelled', { day: -30, time: '11:00' }, { cancel: { by: 'admin', reason: 'Mijoz bilan bog‘lanib bo‘lmadi' } }),
  order('o24', 'mijoz2', 'Uy', null, 'new', { day: 5, time: '12:00' }, { extras: ['ironing'] }),
  order('o25', 'mijoz3', 'Uy', 'toza', 'offered', { day: 8, time: '09:00' }, { service: 'deep', rooms: 3 }),
  order('o26', 'mijoz5', 'Uy', 'toza5', 'completed', { day: -2, time: '13:00' }, {}),
  order('o27', 'mijoz3', 'Uy', 'toza3', 'completed', { day: -22, time: '09:00' }, { service: 'office', confirmed: true, review: review(5, 'Toza va tartibli ish.') }),
];

export const FAVORITES = { mijoz: ['standard', 'deep'], mijoz2: ['standard'], mijoz3: ['deep'] };

export const ANNOUNCEMENT = { audience: 'all', title: 'Demo e’lon: bayram kunlari ish tartibi', body: 'Bayram kunlarida buyurtmalarni oldindan bering. Bu namunaviy e’lon.' };

export const CONTACT_MESSAGES = [
  { name: 'Demo mehmon 1', contact: 'mehmon1.demo@example.com', message: 'Ofisimiz uchun haftada ikki marta tozalash narxi qancha bo‘ladi?', handled: false },
  { name: 'Demo mehmon 2', contact: '+998000000901', message: 'Yakshanba kuni ham buyurtma qabul qilasizlarmi?', handled: false },
  { name: 'Demo mehmon 3', contact: 'mehmon3.demo@example.com', message: 'Gilam yuvish xizmati ham bormi?', handled: true },
];

/** The same name always gives the same UUID, so a second run finds what the first one made. */
export function stableUuid(name) {
  const h = createHash('sha256').update(`saranjom-demo:${name}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SLOT = HOUR / 2;
const TASHKENT = 5 * HOUR;

/** When the visit is, on a half hour, relative to the moment the seed runs. */
export function slotTime(o, now) {
  if (o.at.hours !== undefined) {
    const at = now.getTime() + o.at.hours * HOUR;
    // "Ready" is the nearest slot; work under way must already have begun.
    return new Date((o.at.hours < 0 ? Math.floor(at / SLOT) : Math.round(at / SLOT)) * SLOT);
  }
  const date = new Date(now.getTime() + TASHKENT + o.at.day * DAY).toISOString().slice(0, 10);
  return new Date(`${date}T${o.at.time}:00+05:00`);
}

/** Every moment in an order's life. Past events are never later than `now`. */
export function timeline(o, now, durationMinutes) {
  const scheduledAt = slotTime(o, now);
  const clamp = (time, latest) => new Date(Math.min(time, latest));
  const nowMs = now.getTime();
  const createdAt = clamp(scheduledAt.getTime() - o.lead * DAY, nowMs - 3 * HOUR);
  const worked = ['accepted', 'ready', 'in_progress', 'completed'].includes(o.state) || o.cancel?.afterAccept;
  const acceptedAt = worked ? clamp(createdAt.getTime() + HOUR, nowMs - 2 * HOUR) : null;
  const startedAt = ['in_progress', 'completed'].includes(o.state) ? clamp(scheduledAt.getTime(), nowMs - 10 * 60_000) : null;
  const done = o.state === 'completed';
  const completedAt = done ? clamp(scheduledAt.getTime() + durationMinutes * 60_000, nowMs - 5 * 60_000) : null;
  return {
    scheduledAt,
    endsAt: new Date(scheduledAt.getTime() + durationMinutes * 60_000),
    createdAt,
    acceptedAt,
    startedAt,
    completedAt,
    reviewedAt: done && o.review ? clamp(completedAt.getTime() + 3 * HOUR, nowMs - 60_000) : null,
    cancelledAt: o.state === 'cancelled' ? clamp(createdAt.getTime() + DAY, nowMs - HOUR) : null,
  };
}
