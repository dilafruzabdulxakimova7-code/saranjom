# Xavfsizlik hisoboti

Sana: 2026-12-13. Bu — loyiha muallifining o‘z tekshiruvi. **Mustaqil pentest o‘tkazilmagan** va hosting’dagi
haqiqiy deploy tekshirilmagan.

## Tekshirilgan himoyalar

| Xavf | Himoya | Qanday tekshirildi |
|---|---|---|
| Begona ma’lumotni o‘qish | RLS barcha jadvallarda; brauzer buyurtma, manzil va chatni bazadan to‘g‘ridan-to‘g‘ri o‘qiy olmaydi; API egalikni tekshiradi, begonaga 404 | `rls.int-spec`, `bookings.int-spec` (pastdagi S8–S10 o‘zgarishlari hali ishga tushirilmagan) |
| Tokensiz / soxta token | Supabase JWT imzosi, issuer, audience; `alg` ro‘yxati | `auth.int-spec`, `authorization.int-spec` |
| Himoyasiz qolib ketgan route | Swagger’dagi har bir route avtomatik tekshiriladi | `authorization.int-spec` |
| Rolni o‘zi o‘zgartirish | Brauzerda yozish huquqi yo‘q; metadata’dagi `role` e’tiborsiz | `auth.int-spec`, `rls.int-spec` |
| SQL injection | Parametrli so‘rovlar; dinamik ustun nomlari faqat qat’iy zod sxemadan | kod ko‘rib chiqildi |
| XSS | React escaping; `dangerouslySetInnerHTML` ishlatilmagan; CSP | qidiruv + E2E CSP ostida |
| CSRF | Cookie emas, `Authorization` sarlavhasi | dizayn |
| Ochiq redirect (`?next=`) | Faqat sayt ichidagi yo‘l | `next-path.spec` |
| SSRF (push manzili) | Faqat ma’lum push xizmatlari hostlari | `schemas.spec` |
| Zararli fayl | 5 MB, haqiqiy JPG/PNG/WEBP baytlari, private bucket, 10 daqiqalik havola | `bookings.int-spec`, `image-type.spec` |
| Soxta to‘lov xabari | HMAC-SHA256, `timingSafeEqual`, summa tekshiruvi | `bookings.int-spec` |
| Spam | 120 so‘rov/daqiqa (IP), aloqa formasi 3/daqiqa, 10 ta ochiq buyurtma, Supabase auth limitlari | qisman: ochiq buyurtma limiti testda |
| Keshda shaxsiy ma’lumot | Service worker faqat build fayllari va offline sahifani saqlaydi | `pwa.spec` |
| Sir git’ga tushishi | `.gitignore` + `scripts/check-secrets.mjs` (CI’da ham) | ishga tushirildi |
| Zaif paketlar | `npm audit` — 0 | ishga tushirildi |

Admin amallari (rol, bloklash, tayinlash, katalog, sozlama, ariza, shikoyat, e’lon) `audit_logs` ga yoziladi.

## Kabinetlar qo‘shilgandan keyingi qayta tekshiruv (2026-12-13)

Usul: faqat **kodni o‘qish**. Server ishga tushirilmadi, so‘rov yuborilmadi, testlar ham ishga tushirilmadi.

| ID | Daraja | Kim, qanday, nima oladi | Tuzatish |
|---|---|---|---|
| S8 | Yuqori | Ishni faqat **taklif** qilingan tozalovchi (admin tayinlagan, hali qabul qilmagan) brauzerdagi o‘z tokeni bilan Supabase REST’dan `bookings` qatorini o‘qib, mijozning ko‘chasi, xonadoni, eshik izohini oladi. API’dagi yashirish chetlab o‘tiladi. Bloklangan foydalanuvchi ham o‘qiy oladi | `20261215000100_no_direct_reads.sql`: `bookings`, `messages`, `addresses` dan `authenticated` o‘qish huquqi olindi |
| S9 | Yuqori | Taklif qabul qilinmasdan buyurtma bekor bo‘lsa, API o‘sha tozalovchiga mijozning manzili, izohi, telefoni, rasmlari va chatini ochadi (holat `pending` emasligi “qabul qilgan” deb hisoblangan) | Endi `accepted_at` tekshiriladi: buyurtma, rasm, chat, shikoyat va sahifa tugmalari |
| S10 | O‘rta | Ishni boshqa tozalovchidan olgan kishi avvalgisining mijoz bilan yozishmasini o‘qiydi | Tozalovchiga faqat o‘zi qabul qilgandan keyingi xabarlar ko‘rinadi |
| S11 | O‘rta | `DATABASE_CA_CERT` bo‘sh bo‘lsa, API baza serverining shaxsini tekshirmaydi (aloqa faqat shifrlangan). Tarmoqni egallagan hujumchi o‘zini baza qilib ko‘rsata oladi | Qo‘llanma o‘zgartirildi: deploy paytida sertifikat qo‘yilsin |
| S12 | Past | Admin shaxsni tasdiqlovchi hujjatlarni ko‘rgani audit jurnaliga yozilmaydi (chat ochilgani yoziladi) | Ochiq |
| S13 | Past | Ochiq buyurtma, rasm va hujjat limitlari “sanab, keyin yozish” tarzida: bir vaqtda ko‘p so‘rov bilan bir nechtaga oshirish mumkin. Bitta foydalanuvchining push obunalari soni cheklanmagan | Ochiq |

Bu tekshiruvda qaralmadi: ishlayotgan ilova, paketlar zaifligi (`npm audit` qayta ishga tushirilmadi), Supabase
loyiha sozlamalari.

## Qolgan xavflar

| ID | Daraja | Tavsif | Nima qilish |
|---|---|---|---|
| S1 | O‘rta | CSP’da `script-src 'unsafe-inline'` (statik Next.js talabi) va login tokeni `localStorage` da. XSS topilsa token o‘g‘irlanishi mumkin | Tashqi skript qo‘shmang |
| S2 | O‘rta | CSP `connect-src` da `*.supabase.co`, `*.onrender.com` — keng | Deploy’dan keyin `render.yaml` va `Caddyfile` da aniq manzillar bilan almashtiring |
| S3 | O‘rta | Render’da mijoz IP’si to‘g‘ri aniqlanishi (`trust proxy = 1`) tekshirilmagan; noto‘g‘ri bo‘lsa rate limit ko‘p odamga umumiy bo‘lib qoladi | Deploy’dan keyin tekshirish |
| S4 | Past | Supabase’da “Confirm phone” o‘chiq bo‘lsa, uning sign-up API’si email ro‘yxatdan o‘tganini bildiradi. Sayt interfeysi buni ko‘rsatmaydi | Qabul qilingan |
| S5 | Past | Server rasmlarni qayta kodlamaydi: API’ga to‘g‘ridan-to‘g‘ri yuklangan rasmda EXIF (joylashuv) qolishi mumkin. Sayt orqali yuklashda rasm qayta kodlanadi | Keyin server tomonda tozalash |
| S6 | Past | Admin uchun ikki bosqichli tasdiqlash yo‘q | Kuchli parol; keyin MFA |
| S7 | Huquqiy | Maxfiylik siyosati va shartlar — namuna matn | Huquqshunos tasdig‘i |

## Sir oshkor bo‘lsa

Supabase → API Keys’da secret key’ni bekor qilib yangisini yarating; Database parolini almashtiring;
Render’da qiymatlarni yangilang. Git tarixiga tushgan bo‘lsa ham avval **kalitni bekor qilish** shart.
