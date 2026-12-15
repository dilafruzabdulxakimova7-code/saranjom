# Demo ma’lumotlar

Hammasi to‘qima: ismlarda “(demo)”, emaillar `example.com` da, telefonlar `+99800…` (bunday operator kodi yo‘q),
ko‘chalar “Namuna” va “Sinov”. Rasmlar chizilgan illyustratsiya bo‘lib, ustida “NAMUNA RASM” yoki
“DEMO HUJJAT — HAQIQIY EMAS” deb yozilgan.

## Buyruqlar

```powershell
cd D:\Projects\saramjon
npm run demo:check            # sozlama va ma’lumotni tekshiradi, hech narsaga ulanmaydi
npm run demo:seed             # yaratadi yoki yetishmayotganini to‘ldiradi
npm run demo:clean            # nima o‘chishini ko‘rsatadi (hech narsani o‘chirmaydi)
npm run demo:clean -- --yes   # faqat demo hisoblarga tegishli narsalarni o‘chiradi
```

`demo:seed` va `demo:clean` uchun lokal Supabase ishlab turishi kerak ([LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md)).

## Nima yaratiladi

| Narsa | Soni |
|---|---|
| Hisoblar | 16: 1 admin, 6 mijoz, 6 tozalovchi, 3 nomzod |
| Buyurtmalar | 27: 15 yakunlangan, 3 bekor qilingan, 1 bajarilmoqda, 4 qabul qilingan, 2 taklif qilingan, 2 yangi |
| Sharhlar | 12 (4 tasi saytdagi “mijozlar fikri” uchun tanlangan) |
| Shikoyatlar | 3: ochiq, ko‘rib chiqilmoqda, hal qilingan |
| Chat xabarlari | 11 ta, 5 buyurtmada |
| Manzillar | 9 |
| Hujjatlar | 4 (bittasi admin tasdiqlashini kutadi) |
| Arizalar | 2 ta kutilmoqda, 1 ta rad etilgan, 6 ta tasdiqlangan |
| Boshqa | sevimli xizmatlar, 1 e’lon, 3 murojaat (1 tasi ko‘rilgan), bildirishnomalar |

Asosiy mijozda (`mijoz.demo`): 12 buyurtma — yangi, taklif qilingan, qabul qilingan (2), bajarilmoqda,
yakunlangan (6), bekor qilingan. Asosiy tozalovchida (`tozalovchi.demo`): 2 taklif, 2 qabul qilingan ish
(bittasini hozir boshlash mumkin), 7 yakunlangan, 1 bekor qilingan.

Statistika va grafiklar saytda qo‘lda yozilmagan: hammasi shu yozuvlardan bazada hisoblanadi.

## Qanday yaratiladi

`scripts/seed-demo.mjs` o‘zining API nusxasini bo‘sh portda ishga tushiradi va hamma narsani oddiy foydalanuvchi
kabi API orqali bajaradi: ariza → admin tasdig‘i; buyurtma → tayinlash → qabul → “oldin” rasmi → boshlash →
vazifalar → “keyin” rasmi → tugatish → tasdiq va sharh. Bazaga to‘g‘ridan-to‘g‘ri faqat ikki narsa yoziladi:
**sanalar** o‘tmishga suriladi (API hamma narsani “hozir” deb yozadi), hamda admin roli, ism, telefon va blok
holati o‘rnatiladi.

Ma’lumot ta’rifi: `scripts/demo/data.mjs`. U API’ning o‘z tekshiruv qoidalaridan o‘tishi testlanadi
(`npm test`).

## Qayta ishga tushirish

- Ikkinchi marta ishga tushirilsa, takror yozuv yaratmaydi (buyurtma va xabarlarning identifikatori doimiy).
- Siz ishlagan buyurtma orqaga qaytarilmaydi (masalan, boshlagan ishingiz boshlanganicha qoladi).
- Sanasi o‘tib ketgan, hali boshlanmagan demo buyurtmalar yana kelasi kunlarga suriladi.
- Toza holatdan boshlash: `npm run demo:clean -- --yes`, keyin `npm run demo:seed`.

## Tozalash nimaga tegmaydi

- Demo bo‘lmagan hisoblar va ularning buyurtmalari.
- Demo tozalovchi haqiqiy (demo bo‘lmagan) mijozga ish bajargan bo‘lsa, o‘sha hisob saqlab qolinadi.
- Xizmatlar, hududlar, narxlar va sozlamalar.

Butun lokal bazani noldan boshlash uchun `npm run db:reset` bor, lekin u **hamma** lokal ma’lumotni (demo bo‘lmaganini
ham) o‘chiradi.
