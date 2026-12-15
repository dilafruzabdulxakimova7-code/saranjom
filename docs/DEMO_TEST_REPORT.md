# Demo muhit: tekshiruv hisoboti

Sana: 2026-12-15. Shox: `feature/saranjom-2`.

> **Muhim:** demo ma’lumot hali **haqiqiy bazaga yozib ko‘rilmagan**. Docker Desktop o‘chiq edi va ruxsatsiz
> yoqilmadi. Quyida “tekshirilmagan” deb ko‘rsatilganlar ishlaydi deb hisoblanmasin.

## Tekshirilgan (Docker’siz)

| Tekshiruv | Natija |
|---|---|
| `npm run typecheck` | xatosiz |
| `npm run lint` | xatosiz |
| `npm test` — loyiha unit testlari | 82/82 (shundan 9 tasi yangi: demo tugmalar, hisob almashganda keshni tozalash, avatar) |
| `npm test` — demo testlari (`scripts/demo`) | 35/35: faqat lokal bazaga ruxsat, ma’lumot API qoidalaridan o‘tishi, vaqt ketma-ketligi, rasmlar, port tanlash, env fayli |
| `npm run demo:check` | o‘tdi (hech narsaga ulanmaydi) |
| Sayt va API build | muvaffaqiyatli |
| Demo belgisisiz build (production holati) | demo parollari bo‘lgan fayl: **0** |
| Demo belgisi bilan login sahifasi (320, 390, 1280 px; uz va ru) | 3 ta tugma ko‘rinadi, chetga chiqqan element yo‘q. Konsolda faqat “ulanib bo‘lmadi” (Supabase o‘chiq) |
| `demo:start` Supabase o‘chiq holda | tushunarli xabar bilan to‘xtadi |
| Maxfiy kalit tekshiruvi (`scripts/check-secrets.mjs`) | topilmadi |

## Tekshirilmagan (Docker kerak)

| Nima | Holat |
|---|---|
| `npm run demo:seed` (hisoblar va 27 buyurtma yaratilishi, qayta ishga tushirishda takrorlanmasligi) | ishga tushirilmagan |
| `npm run demo:clean` | ishga tushirilmagan |
| Demo tugma orqali haqiqiy kirish, uchala kabinetning to‘lishi | ko‘rilmagan |
| `demo:start` to‘liq (API + sayt) | ishga tushirilmagan |
| `npm run test:integration`, `npm run test:e2e` | bu o‘zgarishlardan keyin ishga tushirilmagan |

## Tekshiruvda topilib tuzatilganlar

- Yarim tunda ishga tushirilsa, “hozir boshlanadigan” ish ertangi kunga o‘tib, boshqa ish bilan to‘qnashardi.
- Demo tugmalar paydo bo‘lgach, brauzer testlaridagi “Kirish” qidiruvi 4 ta tugma topib, testlarni yiqitardi.
- Chiqmasdan boshqa hisobga kirilsa, oldingi hisobning keshlangan ma’lumoti ekranda qolishi mumkin edi.
