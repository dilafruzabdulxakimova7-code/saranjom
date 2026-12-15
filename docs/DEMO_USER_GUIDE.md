# Demo qo‘llanma: har bir rolni sinab ko‘rish

Oldin: [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md) bo‘yicha ishga tushiring. Hisoblar:
[DEMO_ACCOUNTS.md](DEMO_ACCOUNTS.md). Uch rolni bir vaqtda sinash uchun brauzerning oddiy oynasi, inkognito
oynasi va ikkinchi brauzerdan foydalaning (bitta oynada bitta hisob bo‘ladi).

Qaysi qadamlar haqiqatan tekshirilganini [DEMO_TEST_REPORT.md](DEMO_TEST_REPORT.md) da ko‘ring.

## Mehmon (kirmasdan)

1. Bosh sahifa, **Xizmatlar**, **Narxlar** (kalkulyator: xizmat, xonalar, hudud → narx).
2. **Ro‘yxatdan o‘tish**: kod test pochtasiga keladi (http://127.0.0.1:54324).
3. **Kirish**: pastdagi demo tugmalaridan biri.

## Mijoz (`mijoz.demo`)

1. **Boshqaruv** — faol buyurtmalar, keyingi tashrif, sarflangan summa.
2. **Yangi buyurtma** — 8 qadamli usta; saqlangan manzillar tayyor turadi.
3. **Buyurtmalarim** — holatlar bo‘yicha ro‘yxat; buyurtmani oching:
   - *bajarilmoqda* — vazifalar ro‘yxati va “oldin” rasmi;
   - *yakunlangan, sharhsiz* — ishni tasdiqlang, baho va sharh qoldiring;
   - *sinov kartasi, to‘lanmagan* (bugungi buyurtma) — to‘lov tugmasi (sinov, pul yechilmaydi);
   - qabul qilinmagan yoki rejadagi buyurtmani bekor qilish.
4. **Xabarlar** — tozalovchi bilan chat.
5. **Sevimlilar, Manzillarim, Sharhlarim, To‘lovlar, Bildirishnomalar, Profil, Xavfsizlik**.

## Tozalovchi (`tozalovchi.demo`)

1. **Boshqaruv** — bugungi ishlar, daromad, reyting.
2. **Yangi ishlar** — taklif va ochiq buyurtmalar; **Qabul qilish**.
3. **Ishlarim** — bugungi qabul qilingan ishni oching: **oldin** rasmini yuklang → boshlang → vazifalarni belgilang →
   **keyin** rasmini yuklang → **Ishni tugatish**. Mijoz oynasida holat o‘zgarishini ko‘ring.
4. **Ish jadvali, Hududlar, Xizmat turlari** — o‘zgartirib saqlang.
5. **Daromad, Reytinglar, Hujjatlar, Xabarlar, Bildirishnomalar**.

Rasm sifatida istalgan JPG/PNG/WEBP (5 MB gacha) yuklash mumkin. Haqiqiy uy yoki hujjat suratini yuklamang.

## Admin (`admin.demo`)

1. **Boshqaruv** va **Analitika** — sonlar va grafiklar bazadan hisoblanadi.
2. **Buyurtmalar** — filtr; yangi buyurtmani ochib **Tozalovchi tayinlash**.
3. **Arizalar** — `nomzod1`, `nomzod2`: hujjatni ko‘ring, tasdiqlang yoki rad eting.
4. **Mijozlar, Tozalovchilar, Foydalanuvchilar** — bloklash/blokdan chiqarish.
5. **Xizmatlar, Narxlar, Hududlar** — narxni o‘zgartirsangiz, kalkulyator yangi narxni ko‘rsatadi.
6. **Shikoyatlar** — ochiq shikoyatga javob bering. **Sharhlar** — yashirish yoki saytga tanlash.
7. **Chat nazorati, Murojaatlar, E’lon yuborish, To‘lovlar, Audit jurnali, Sozlamalar**.

Sinab bo‘lgach, boshlang‘ich holat: `npm run demo:clean -- --yes`, keyin `npm run demo:seed`.
