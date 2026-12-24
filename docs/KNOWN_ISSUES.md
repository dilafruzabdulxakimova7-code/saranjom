# Ma’lum kamchiliklar va bajarilmagan ishlar

Hammasi halol, “tayyor” deb ko‘rsatilmagan.

## Bajarilmagan funksiyalar
| Nima | Sabab / nima kerak |
|---|---|
| **Google orqali kirish** | Egasi Google Cloud’da OAuth client ID ochishi kerak (tashqi hisob). Kalit chatga yuborilmaydi; tugma ko‘rsatilmaydi. |
| **SMS kod va faqat telefon bilan ro‘yxatdan o‘tish** | Pullik SMS provayder va sxema o‘zgarishi kerak. Hozir email majburiy, telefon ixtiyoriy; email kodi sozlangan bo‘lsa so‘raladi. |
| **Push-bildirishnomalar** | VAPID kalitlari (maxfiy kalit serverda) va obuna jadvali kerak. Hozir bildirishnomalar ilova ichida (har 30 soniyada yangilanadi). `docs/PWA_REPORT.md`. |
| **Onlayn karta to‘lovi** | Haqiqiy to‘lov provayderi ulanmagan (Click/Payme/Uzum uchun tadbirkorlik shartnomasi va maxfiy kalit kerak); “Sinov karta” faqat demo rejimda. Jonli sayt naqd pul bilan ishlaydi. “Hisob-kitob” pul o‘tkazmaydi — tashqarida qilingan o‘tkazmani **qayd etadi**. |
| **Shartnoma matnlari** | Shablon. Kompaniya rekvizitlari bo‘sh yoki namunaviy. Haqiqiy faoliyatdan oldin yurist tekshirishi va Sozlamalar → Shartnomalarda rekvizitlar to‘ldirilishi kerak. Imzo — “rozilik qayd etildi” (ism, vaqt, IP), elektron raqamli imzo (ERI) emas. |
| **Promo-kod / bonus ballar** | Rejalashtirilmadi: pul hisobiga (komissiya, tozalovchi ulushi) tegadi, alohida qaror va test talab qiladi. |
| **Takrorlanuvchi buyurtmalar (obuna)** | Qayta buyurtma bir bosish bilan bor, avtomatik takrorlanish yo‘q. |

## Sinalmagan
- **Haqiqiy telefon va brauzerlar:** Safari, Firefox, Android Chrome, iOS’da PWA o‘rnatish — sinalmagan (faqat Chromium + o‘lcham emulyatsiyasi).
- **Passkey haqiqiy qurilmada** (Face ID, Touch ID, Android barmoq izi, Windows Hello): sinalmagan; Chromium virtual autentifikatori bilan sinalgan. Jonli saytda HTTPS va to‘g‘ri `PUBLIC_URL` kerak, domen o‘zgarsa passkeylar qayta qo‘shiladi.
- **Docker image yig‘ilishi, Render va Supabase (surat/hujjat yuklash), email relay** — jonli muhit sinalmagan. Supabase Storage’ga surat yuklash hujjatlar bilan bir xil kod yo‘li, lekin jonli sinovdan o‘tmagan.
- **Yuklama sinovi** (ko‘p foydalanuvchi bir vaqtda) o‘tkazilmagan; SQLite bitta serverga mo‘ljallangan.
- **Ekran o‘quvchi** (NVDA, VoiceOver) bilan qo‘lda tekshirilmagan: ARIA, belgilar, fokus avtomatik tekshirilgan (kontrast, nom, h1), lekin eshitib ko‘rilmagan.

## Ma’lum cheklovlar
- **Joylashuvni kuzatish** faqat tozalovchining sahifasi ochiq turganda ishlaydi: brauzer fonda yoki ekran o‘chiq bo‘lsa yubormaydi (doimiy fon kuzatuvi uchun alohida mobil ilova kerak). Haqiqiy telefonda sinalmagan.
- **Taxminiy vaqt (ETA)** to‘g‘ri chiziq masofasi va shahar tezligidan hisoblanadi — yo‘l va tirbandlik hisobga olinmaydi.
- **Xarita rasmlari** OpenStreetMap’ning ochiq serveridan olinadi: u og‘ir tijoriy yuklama uchun mo‘ljallanmagan. Foydalanuvchi ko‘paysa, pullik yoki o‘z tile serveriga o‘tish kerak (hozircha Sozlamalarda o‘chirib qo‘yish mumkin).
- Xaritada yaqin belgilar ustma-ust tushishi mumkin (guruhlash yo‘q) — yaqinlashtirilsa ajraladi.
- **Xulq o‘zgarishi:** bekor qilish soatlari va qaytarish foizi endi buyurtma berilgan paytdagi shartnomadan olinadi; admin sozlamani o‘zgartirsa, eski buyurtmalarga ta’sir qilmaydi.
- Foydalanuvchi yozgan matnlar (sharh, izoh, tozalovchi haqida) tarjima qilinmaydi; demo sharhlar o‘zbekcha.
- Bosh sahifadagi “oldin/keyin” rasmlari — namunaviy stok suratlar (sahifada shunday yozilgan); haqiqiy buyurtma suratlari tozalovchi tomonidan yuklanadi.
- Brauzer tili “en” bo‘lsa ham sayt o‘zbekcha ochiladi (inglizcha — tanlov bilan); rus tili brauzer bo‘yicha avtomatik.
- Tahlil sahifasida davr ishning rejalashtirilgan sanasi bo‘yicha (to‘lov sanasi emas). Oldingi davr ma’lumoti bo‘lmasa foiz o‘zgarishi ko‘rsatilmaydi.
- Bosh sahifadagi diagramma raqamlarida kichik qiymatlar jadvalda (ekran o‘quvchi uchun) va ustiga kelganda ko‘rinadi.
- `docs/SECURITY_AUDIT.md` dagi ochiq masalalar (O-02, O-03, O-05, O-06, O-11 va O-01 qoldig‘i). **O-01:** kod tuzatilgan, lekin Render proksi zanjiri jonli tekshirilmagan (`TRUSTED_PROXY_HOPS=1` taxmin) — joylagandan keyin tekshirilsin.
- **Qidiruv tizimlari:** ilova hash-marshrutli bitta sahifa, shuning uchun `sitemap.xml`da faqat bosh sahifa; ichki sahifalar indekslanmaydi (kirish talab qilinadigan sahifalar uchun bu to‘g‘ri). Open Graph rasmi (`img/og.jpg`) bor.
- **Telefonda** juda tor ekranda (≤360 px) pastki menyuda faqat faol bo‘lim yozuvi ko‘rinadi, qolganlari ikonka (ekran o‘quvchi uchun matn bor). Zich diagrammalarda (30 kunlik daromad) ustun telefonda ingichka — bosish uchun bir oz aniqlik kerak, ma’lumot jadvalda ham bor.
- **Boshqariladigan matnlar** (shior, e’lon, shartlar, maxfiylik, manzil, ish vaqti) uch tilda administrator tomonidan kiritiladi — avtomatik tarjima yo‘q; til bo‘sh qoldirilsa o‘zbekchasi ko‘rsatiladi.
- Tizim sozlamalari (muhit o‘zgaruvchilari: kalitlar, SMTP, Supabase) **panelda tahrirlanmaydi** — faqat holati ko‘rsatiladi: maxfiy qiymat brauzerga chiqmasligi uchun.
- **Test eslatmalari:** `e2e/progress.js` bir soatda 14 martadan ko‘p ishga tushirilsa, surat yuklash limiti (30/soat) to‘xtatadi — serverni qayta ishga tushiring. `drawers.js`ning serverdan keyingi **birinchi** ishga tushishida bir marta vaqt tugadi (4 ta keyingi ishga tushishda takrorlanmadi) — sovuq ishga tushish deb baholandi, sababi isbotlanmagan.
- Ro‘yxatdan o‘tish uchun jonli saytda email relay ishlamasa va `REQUIRE_EMAIL_CODE` o‘zgarmagan bo‘lsa, hech kim ro‘yxatdan o‘ta olmaydi — Render’da `REQUIRE_EMAIL_CODE=0`.

## Egasi bajarishi kerak
Eng muhimi `docs/SECURITY_AUDIT.md` boshidagi ro‘yxat (demo akkauntlarni bloklash, `ADMIN_EMAILS`, `SEED_DEMO=0`). Kod GitHub’ga push qilinmagan va Render’ga joylanmagan — jonli sayt hali eski holatda.

## Demo qum maydoni (2026-12-24)
- Demo baza Render’ning vaqtinchalik diskida: har qayta ishga tushganda va har `DEMO_RESET_HOURS` soatda (hech kim ishlamayotganda) toza nusxadan boshlanadi. Demo ma’lumot Supabase’ga saqlanmaydi.
- Demo bazaga kirgan odamning sessiyasi shu yangilanishda yopiladi: qayta kirish kerak.
- Demo hisoblar ochiq parol bilan kiriladi, lekin tezlik chegarasi bor (bir IP’dan daqiqasiga 60 ta).
- Demo kirgandan keyin sahifa katalogni qayta yuklaydi (demo bazadan); sessiya tugasa yoki chiqilsa asosiy bazadan. Bir vaqtda ikki xil sessiya (demo va haqiqiy) bitta brauzerda ochilmaydi: oxirgi kirgani amal qiladi.
- `CLIENT_IP_HEADER=cf-connecting-ip` — Render Cloudflare orqasida turishiga tayanadi (Render hujjatlari bo‘yicha). Render buni o‘zgartirsa yoki to‘g‘ridan-to‘g‘ri ulanishga ruxsat bersa, sarlavhani soxtalashtirish mumkin: shunda `CLIENT_IP_HEADER` ni bo‘shatib, `TRUSTED_PROXY_HOPS=2` sinab ko‘ring.
