# UI/UX auditi va mavjud holat — SARANJOM

> Bu hujjat — **boshlang‘ich holat auditi** (redizayndan oldin). Yakuniy holat: `REDESIGN_REPORT.md`, `QA_FINAL_REPORT.md`, `KNOWN_ISSUES.md`.

Sana: 2026-12-16. Asos: `5ce77ef`.

## Mavjud holat

Python (Starlette) + SQLite + build'siz vanilla JS SPA (hash marshrut), PWA manifest, uz/ru. Rollar: mijoz, tozalovchi, admin; “arizachi” — tasdiqlanmagan tozalovchi. Auditdan oldin 38 test o‘tgan.

Oldingi Next.js/NestJS ilovasi `feature/saranjom-2` va `develop` branch'larida qolgan.

## O‘lchov

Usul: lokal server, demo ma’lumot, headless Chromium. 5 rol, 39 sahifa, 320 / 360 / 390 / 430 / 768 / 1024 / 1280 / 1440 / 1920 px — 351 tekshiruv. Faqat o‘zbek tilida; haqiqiy telefon, Safari va Firefox sinalmagan.

| Natija | Qayerda |
|---|---|
| Sahifa gorizontal scroll bo‘lmaydi | hamma joyda ✅ |
| **“Ro'yxatdan o'tish” tugmasi ekrandan chiqib qirqilgan** | 320, 360 px, barcha ochiq sahifalar |
| Pastki menyu yozuvlari kesilgan (“Buyurtmalar…”, “Foydalanuvc…”) | 320–390 px, mijoz va admin |
| Bosish maydoni 40 px dan kichik (logo, til, qo‘ng‘iroq, avatar, kichik tugmalar) | barcha telefon o‘lchamlari |
| Kontrast WCAG AA dan past: kulrang matn 4.45, yulduzlar 2.15, buyurtma qadamlari 3.86 | 11 sahifa |
| Qidiruv maydonida nom (label) yo‘q | admin buyurtmalar va foydalanuvchilar |
| `h1` sarlavha yo‘q | buyurtma sahifasi |
| Arizachi “Takliflar”ni ochsa 403 xato chiqadi | `/#/cleaner/offers` |

## Navigatsiya

- Admin “Sozlamalar (komissiya)” sahifasi (`/admin/settings`) menyuda **hech qayerda yo‘q**.
- Telefonda admin uchun Katalog, Sharhlar, To‘lovlar, Jurnal, Chatlarga menyu yo‘q (yon menyu 900 px dan kichikda yashiriladi).

## Dizayn kuzatuvlari

- Fotosurat yo‘q: bosh sahifada emoji “pufakchalar”, xizmat belgilari ham emoji.
- Faqat yorug‘ rejim; dizayn tokenlari qisman.
- Desktop kabinetlar bo‘sh va bir xil ko‘rinadi; rolga xos muhit yo‘q.
- Skeleton, sahifa o‘tishi, sonlar animatsiyasi yo‘q.
- Modal oynada fokus qamalmaydi va yopilganda qaytmaydi (`js/core.js:123`); Escape ishlaydi.

## Talablar bilan farq

| Talab | Hozir |
|---|---|
| Dark / Light | faqat Light |
| 3 til | uz, ru. Ingliz tili yo‘q; bazada `lang` faqat uz/ru, katalog nomlari ham |
| Parolni ko‘rsatish, tasdiqlash maydoni, “meni eslab qol” | yo‘q |
| Ro‘yxatdan o‘tishda OTP | yo‘q |
| Passkey / biometrika | yo‘q |
| Google orqali kirish | yo‘q (Google Cloud'dan kalit kerak) |
| SMS OTP | yo‘q (pullik provayder kerak) |
| Hujjat / rasm yuklash | yo‘q (endpoint ham yo‘q) |
| Sevimli tozalovchilar | API bor, interfeys yo‘q |
| PWA offline | shell to‘liq keshlanmaydi (`sw.js` da `views-*.js` yo‘q), offline xabari yo‘q |

## Reja

Texnologiya almashtirilmaydi: mavjud ilova ustida ishlanadi, biznes mantiq va testlar saqlanadi.

| Bosqich | Ish | Tayyorlik o‘lchovi |
|---|---|---|
| 2 | Dizayn tizimi: tokenlar, Light/Dark, komponentlar | AA kontrast ikkala rejimda |
| 3 | Sarlavha va navigatsiya: kesilish, admin “Yana” menyusi | 0 ta kesilgan element; har sahifa menyudan ochiladi |
| 4 | Rol kabinetlari, arizachi holati, hujjat yuklash | rol ruxsatlari testlari |
| 5 | Login/Register, email kodi | auth testlari |
| 6 | Passkey (WebAuthn) | virtual autentifikator bilan to‘liq E2E |
| 7 | Ingliz tili | tarjima to‘liqligi testi |
| 8 | Responsive yakuni (3 tilda) | 9 o‘lcham |
| 9 | PWA/offline | offline rejimda ochiladi, API keshlanmaydi |
| 10 | Litsenziyali rasmlar, animatsiya | reduced-motion hurmat qilinadi |
| 11 | QA, xavfsizlik, performance, hujjatlar | yakuniy hisobot |
