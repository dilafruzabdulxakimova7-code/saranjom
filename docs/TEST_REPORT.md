# Test hisoboti

Sana: 2026-12-13. Muhit: Windows 11, Node 24.20, lokal Supabase (Docker), Chromium (Playwright 1.66).
Barcha natijalar toza build’dan keyin olingan.

## Yakuniy natija

| Tekshiruv | Natija |
|---|---|
| `npm run lint` | toza |
| `npm run typecheck` (shared, api, web, e2e) | toza |
| Unit testlar | **69 / 69** (shared 35, api 19, web 15) |
| API integratsiya + RLS + auth (haqiqiy baza va email kodi) | **62 / 62** |
| Brauzer testlari (E2E) | **17 / 17** (desktop + Pixel 7 emulyatsiyasi) |
| Zaxiradan tiklash | o‘tdi: 24 jadval, 13 726 qator mos |
| Sir qidiruvi | toza |
| `npm audit` | 0 zaiflik |
| Linux’da toza o‘rnatish va build (Node 26, Debian konteyneri) | o‘tdi |

## Nimalar qamrab olingan

- **Auth:** email kodi (noto‘g‘ri va qayta ishlatilgan kod), tasdiqlanmagan login, parol tiklash, zaif parol,
  soxta/imzosiz token, rolni o‘zgartirishga urinish, bloklash.
- **Buyurtma:** soxta narx, 6 marta bir vaqtda yuborish, noto‘g‘ri vaqt, begona manzil, 10 ta ochiq buyurtma limiti.
- **Poyga:** ikki tozalovchi bitta ishga; bitta tozalovchi ustma-ust ikki ishga (12 marta takrorlanadi).
- **Fayl:** soxta rasm, 6 MB, takror yuklash, begona yuklash, imzosiz havola.
- **Chat, shikoyat, to‘lov:** takror xabar, yopiq chat, xato to‘lov, takror webhook, noto‘g‘ri summa, qaytarish.
- **Ruxsatlar:** barcha API route’lar, barcha jadvallarda RLS.
- **Brauzer:** barcha ommaviy sahifalar ikki tilda (konsol xatosi va gorizontal skroll yo‘q), ichki havolalar,
  to‘liq buyurtma yo‘li, admin paneli, PWA offline va keshda shaxsiy ma’lumot yo‘qligi.
- **Server uzilishi:** baza o‘chiq bo‘lsa API yiqilmaydi, 503 qaytaradi.

## Testlar topgan va tuzatilgan xatolar

| Xato | Ta’siri | Tuzatildi |
|---|---|---|
| Ustma-ust ikki ishni bir vaqtda qabul qilishda deadlock → 500 | Tozalovchi tushunarsiz xato olardi | Tozalovchi bo‘yicha lock |
| Windows build’ida sahifalar orasidagi o‘tish fayllari 404 | Lokal build’da o‘tishlar sekin, konsol xatolari | `fix-export-paths.mjs` |
| Mavjud email bilan ro‘yxatdan o‘tish email borligini bildirardi | Maxfiylik | Ikkala holat bir xil ko‘rinadi |
| Swagger ishlab chiqarishda ham ochiq qolardi | Ortiqcha ma’lumot | Ishlab chiqarishda o‘chiq |
| Bo‘sh `VAPID_SUBJECT` push’ni buzardi | Push ishlamasdi | Bo‘sh qiymat sukut bo‘yicha qabul qilinadi |
| Bloklashni tasdiqlash tugmasi “Saqlash” deb yozilgan | Chalg‘ituvchi | Amal nomi yoziladi |
| Push manzili orqali ichki tarmoqqa so‘rov (SSRF) | Xavfsizlik | Hostlar ro‘yxati |

## Sinalmaganlar

[KNOWN_ISSUES.md](KNOWN_ISSUES.md) dagi “Hali qilinmagan / tekshirilmagan” bo‘limiga qarang.

## Qayta ishga tushirish

```powershell
npm run db:start; npm run env:local
npm run lint; npm run typecheck; npm test; npm run test:integration
npm run build; npx playwright install chromium; npm run test:e2e
npm run restore-test
```
