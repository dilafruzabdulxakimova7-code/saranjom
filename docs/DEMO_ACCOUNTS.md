# Demo hisoblar

> **Faqat lokal ishlab chiqish / namoyish uchun.** Internetdagi demo uchun: [DEMO_HOSTED.md](DEMO_HOSTED.md) (maxfiy parollar).
> Parollar ochiq yozilgani sababli bu hisoblar internetdagi
> bazaga hech qachon yaratilmaydi: `demo:seed` faqat shu kompyuterdagi (127.0.0.1 / localhost) Supabase bilan
> ishlaydi, boshqa manzil yoki `NODE_ENV=production` bo‘lsa to‘xtaydi.

Hisoblar `npm run demo:seed` ishga tushgandan keyin paydo bo‘ladi. Ular oldindan tasdiqlangan — email kodi
so‘ralmaydi. Login sahifasida uchta asosiy hisob uchun “... sifatida kirish” tugmalari chiqadi.

## Asosiy hisoblar

| Rol | Email | Parol | Nima uchun |
|---|---|---|---|
| Admin | `admin.demo@example.com` | `Demo-Admin-2026` | Boshqaruv markazi: buyurtmalar, odamlar, arizalar, narxlar, analitika, shikoyatlar |
| Mijoz | `mijoz.demo@example.com` | `Demo-Mijoz-2026` | 12 ta buyurtma har xil holatda; yangi buyurtma, chat, to‘lov, sharh |
| Tozalovchi | `tozalovchi.demo@example.com` | `Demo-Toza-2026` | Takliflar, hozir boshlasa bo‘ladigan ish, tarix, daromad, jadval |

## Qo‘shimcha hisoblar

Admin ro‘yxatlari bo‘sh ko‘rinmasligi uchun. Parol roli bo‘yicha yuqoridagi bilan bir xil.

| Rol | Email | Parol |
|---|---|---|
| Mijozlar | `mijoz2.demo@example.com` … `mijoz6.demo@example.com` | `Demo-Mijoz-2026` |
| Tozalovchilar | `tozalovchi2.demo@example.com` … `tozalovchi6.demo@example.com` | `Demo-Toza-2026` |
| Ishga ariza berganlar | `nomzod1.demo@example.com`, `nomzod2.demo@example.com` (kutilmoqda), `nomzod3.demo@example.com` (rad etilgan) | `Demo-Mijoz-2026` |

## Qoidalar

- Admin roli ro‘yxatdan o‘tishda berilmaydi: uni faqat shu kompyuterda ishlaydigan skript bazada tayinlaydi.
- `demo:seed` qayta ishga tushirilsa, demo hisoblarning paroli shu jadvaldagiga qaytariladi va bloklari olinadi.
- Haqiqiy foydalanuvchilarning email kodi (OTP) bilan ro‘yxatdan o‘tish tartibi o‘zgarmagan.
- O‘chirish: `npm run demo:clean -- --yes` ([DEMO_DATA_GUIDE.md](DEMO_DATA_GUIDE.md)).
