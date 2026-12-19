// Foydalanish shartlari va maxfiylik siyosati: administrator yozgan matn bo'lsa shuni, bo'lmasa tayyor matnni ko'rsatadi.
import { get, html, loadCatalog, lang, t } from './core.js';

/** Oddiy format: bo'sh qator — abzats; "## " bilan boshlangan qator — sarlavha. Matn html`` orqali ekranlanadi (XSS yo'q). */
const format = (text) => text.split(/\n{2,}/).map((block) => (block.startsWith('## ') ? html`<h3>${block.slice(3).trim()}</h3>` : html`<p>${block.split('\n').map((line, i) => (i ? html`<br>${line}` : line))}</p>`));

async function page(doc, title, fallback) {
  const [cat, custom] = await Promise.all([loadCatalog(), get(`/api/public/content?doc=${doc}&lang=${lang}`)]);
  return { title, html: html`<div class="prose"><h1>${title}</h1>${custom.text ? format(custom.text) : fallback(cat)}<p class="muted"><a href="#/${doc === 'terms' ? 'privacy' : 'terms'}">${doc === 'terms' ? t('Maxfiylik siyosati') : t('Foydalanish shartlari')}</a></p></div>` };
}

const termsDefault = (cat) => html`<p>${t("SARANJOM — mijozlar va tozalovchilarni bog'laydigan platforma. Buyurtma narxi buyurtma berilganda belgilanadi va keyin o'zgarmaydi.")}</p>
  <h3>${t('Bekor qilish')}</h3><p>${t("Tozalovchi buyurtmani qabul qilmagan bo'lsa yoki ishga {n} soatdan ko'p vaqt qolgan bo'lsa, bekor qilish bepul. Undan keyin onlayn to'langan summaning {p}% qaytariladi.", { n: cat.settings.booking.free_cancel_hours, p: cat.settings.booking.late_refund_percent })}</p>
  <h3>${t("Shaxsiy ma'lumotlar")}</h3><p>${t("Manzilingiz va telefon raqamingiz faqat buyurtmani qabul qilgan tozalovchiga ko'rinadi. Parollar xeshlangan holda saqlanadi. Akkauntni istalgan vaqtda o'chirish mumkin.")}</p>
  <h3>${t('Tozalovchilar uchun')}</h3><p>${t("Ariza administrator tomonidan ko'rib chiqiladi. Platforma xizmat haqidan komissiya ushlab qoladi; sizning ulushingiz har bir buyurtmada oldindan ko'rsatiladi.")}</p>`;

const privacyDefault = () => html`<h3>${t("Qanday ma'lumot yig'iladi")}</h3><p>${t("Ism, email, telefon, manzillar, buyurtmalar, sharhlar va chat xabarlari. Tozalovchilardan qo'shimcha ravishda shaxsni tasdiqlovchi hujjat va fotosurat; ish davomida oldin/keyin suratlari.")}</p>
  <h3>${t("Kim ko'radi")}</h3><p>${t("Manzil, telefon va suratlar faqat buyurtmaning mijozi, biriktirilgan tozalovchisi va administratorga ko'rinadi. Hujjatlar faqat egasi va administratorga ko'rinadi. Ma'lumotlar uchinchi tomonga sotilmaydi.")}</p>
  <h3>${t('Joylashuv va xarita')}</h3><p>${t("Tozalovchi joylashuvi faqat u ulashish tugmasini bosganda yuboriladi, faqat oxirgi nuqta saqlanadi va ish tugagach o'chiriladi. Manzil nuqtasini belgilash ixtiyoriy. Xarita foni yoqilgan bo'lsa, brauzeringiz rasmlarni OpenStreetMap serveridan yuklaydi va u server IP manzilingizni ko'radi.")}</p>
  <h3>${t('Parol va biometriya')}</h3><p>${t("Parollar xeshlangan holda saqlanadi. Passkey (barmoq izi, yuz) qurilmaning o'zida tekshiriladi: serverga biometrik ma'lumot kelmaydi, faqat ochiq kalit saqlanadi.")}</p>
  <h3>${t('Cookie va qurilmada saqlash')}</h3><p>${t("Faqat kirish sessiyasi (cookie), til va mavzu tanlovi saqlanadi. Reklama yoki kuzatuv cookie'lari yo'q. Shaxsiy ma'lumot qurilma keshiga yozilmaydi.")}</p>
  <h3>${t('Sizning huquqlaringiz')}</h3><p>${t("Profil sahifasida ma'lumotlaringizni JSON faylda yuklab olish, bildirishnomalarni sozlash, qurilmalardan chiqish va akkauntni o'chirish mumkin. Akkaunt o'chirilganda shaxsiy ma'lumotlar o'chadi, moliyaviy buyurtma tarixi anonim saqlanadi.")}</p>`;

export const legalRoutes = [
  { path: '/terms', render: () => page('terms', t('Foydalanish shartlari'), termsDefault) },
  { path: '/privacy', render: () => page('privacy', t('Maxfiylik siyosati'), privacyDefault) },
];
