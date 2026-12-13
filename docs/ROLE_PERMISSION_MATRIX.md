# Rollar, ruxsatlar va buyurtma jarayoni

GUEST — rol emas, tizimga kirmagan holat. Rol `profiles.role` da; har so‘rovda bazadan o‘qiladi
(`apps/api/src/common/auth.ts`). Brauzerdagi tekshiruv faqat qulaylik uchun.

## Ruxsatlar

| Amal | Guest | Mijoz | Tozalovchi | Admin | Qayerda majburlanadi |
|---|---|---|---|---|---|
| Katalog, narx hisoblash, aloqa formasi | ✅ | ✅ | ✅ | ✅ | RLS (faol qatorlar), throttle |
| Buyurtma yaratish, bekor qilish, tasdiqlash, baholash, shikoyat | ✗ | faqat o‘ziniki | o‘zi mijoz bo‘lsa | bekor qilish | API egalik tekshiruvi |
| Manzil, sevimli xizmatlar | ✗ | o‘ziniki | o‘ziniki | ✗ | API `user_id` |
| Tozalovchi arizasi, hujjat yuklash | ✗ | ✅ | hujjat | ko‘rish/qaror | API, private bucket |
| Ishni ko‘rish | ✗ | ✗ | hududi va xizmatiga mos; manzil qabul qilingandan keyin | ✅ | `present()` |
| Qabul, rad, boshlash, rasm, checklist, yakunlash | ✗ | ✗ | faqat tasdiqlangan va o‘ziga tegishli | ✗ | `@Roles('cleaner')` + `cleaner_id` |
| Chat o‘qish/yozish | ✗ | ishtirokchi | qabul qilgan; faqat qabuldan keyingi xabarlar | o‘qish va yozish (yordam) | `messaging.service` |
| Buyurtma, manzil, chatni bazadan to‘g‘ridan-to‘g‘ri o‘qish | ✗ | ✗ | ✗ | ✗ | `authenticated` rolida `select` yo‘q |
| Foydalanuvchi, katalog, narx, hudud, sozlama, to‘lov, sharh, audit | ✗ | ✗ | ✗ | ✅ | `@Roles('admin')` |
| Admin roli olish | ✗ | ✗ | ✗ | faqat boshqa admin yoki `npm run make-admin` | ro‘yxatdan o‘tish rol qabul qilmaydi |

Har bir admin o‘zgartirishi `audit_logs` ga yoziladi.

## Buyurtma jarayoni

| # | Qadam | Kim | Shart | Holat | Xabar | Xatolar |
|---|---|---|---|---|---|---|
| 1 | Yaratish | Mijoz | vaqt qoidalari, narx mos, ≤10 ochiq | `pending` | admin, mos tozalovchilar | `price_changed`, `too_many_open` |
| 2 | Taklif (ixtiyoriy) | Admin | hududida, vaqt bo‘sh | `pending` + `cleaner_id` | tozalovchi | `schedule_conflict` |
| 3 | Qabul | Tozalovchi | hali ochiq, ustma-ust ish yo‘q | `accepted` | mijoz | `not_available` |
| 4 | Rad / voz kechish | Tozalovchi | `pending`/`accepted` | `pending` | admin (mijoz — agar qabul qilingan bo‘lsa) | `invalid_state` |
| 5 | “Oldin” rasmi | Tozalovchi | `accepted` | — | — | tur/hajm xatosi |
| 6 | Boshlash | Tozalovchi | rasm bor, vaqtidan ≤1 soat oldin | `in_progress` | mijoz | `before_photo_required`, `too_early` |
| 7 | Vazifalarni belgilash, “keyin” rasmi | Tozalovchi | `in_progress` | — | — | |
| 8 | Yakunlash + hisobot | Tozalovchi | “keyin” rasmi bor | `completed` | mijoz | `after_photo_required` |
| 9 | Tasdiqlash | Mijoz | `completed` | `confirmed_at` to‘ladi | tozalovchi | `invalid_state` |
| 10 | Baholash (tasdiqlashni ham bildiradi) | Mijoz | `completed`, bir marta | `confirmed_at` | tozalovchi | `already_reviewed` |
| — | Bekor qilish | Mijoz / Admin | mijoz: ish boshlanmagan | `cancelled` | ikkinchi tomon | 12 soatdan kech bo‘lsa belgilanadi |

“Buyurtma yopildi” = `completed` + `confirmed_at`. Alohida holat qo‘shilmaydi: mavjud ma’lumot va testlar buzilmaydi.
