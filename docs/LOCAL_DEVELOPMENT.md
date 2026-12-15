# Lokal ishga tushirish (Windows 11, PowerShell)

## Kerakli dasturlar

| Dastur | Versiya (shu kompyuterda) | Izoh |
|---|---|---|
| Node.js | 24.20.0 (kamida 22) | |
| npm | 11.19.0 | Node bilan keladi |
| Git | 2.55.0 | |
| Docker Desktop | | Lokal Supabase (baza, kirish tizimi, rasm xotirasi, test pochtasi) uchun **shart** |

Bo‘sh xotira: kamida ~4 GB tavsiya etiladi.

## Tezkor yo‘l

Docker Desktop’ni **o‘zingiz** oching (hech bir skript uni yoqmaydi), tayyor bo‘lishini kuting, keyin:

```powershell
cd D:\Projects\saramjon
npm install
npm run db:start       # lokal Supabase (birinchi marta image’lar yuklanadi, bir necha daqiqa)
npm run env:local      # .env fayllari (bor bo‘lsa o‘zgartirmaydi)
npx supabase migration up   # eski lokal bazaga yangi migratsiyalar; yangi bazada “up to date” deydi
npm run demo:seed      # demo hisob va ma’lumotlar
npm run demo:start     # API va sayt, bitta oynada
```

Keyingi safar faqat: Docker Desktop → `npm run db:start` → `npm run demo:start`.

## Manzillar

`demo:start` oxirida aniq portlar bilan shu ro‘yxatni chiqaradi.

| Nima | Manzil |
|---|---|
| Sayt | http://localhost:3000/uz/ |
| Kirish | http://localhost:3000/uz/login/ |
| API | http://localhost:4000 |
| API holati | http://localhost:4000/health (jarayon), http://localhost:4000/health/ready (baza bilan) |
| API hujjatlari | http://localhost:4000/docs |
| Test pochtasi (ro‘yxatdan o‘tish kodlari) | http://127.0.0.1:54324 |
| Supabase Studio (baza) | http://127.0.0.1:54323 |

```powershell
Invoke-RestMethod http://localhost:4000/health/ready
```

## To‘xtatish

- Sayt va API: `demo:start` oynasida **Ctrl+C**.
- Supabase: `npm run db:stop` — faqat SARANJOM konteynerlarini to‘xtatadi.
- Docker Desktop’ni xohlasangiz o‘zingiz yoping; boshqa loyiha konteynerlari ishlayotgan bo‘lsa, yopmang.

## Ishga tushirish variantlari

| Buyruq | Qachon |
|---|---|
| `npm run demo:start` | Saytni qurib, tayyor fayllarni beradi. Eng kam xotira oladi |
| `npm run demo:start -- --no-build` | Kod o‘zgarmagan bo‘lsa, oxirgi qurilgan saytni ishlatadi |
| `npm run demo:start -- --dev` | Kod o‘zgartirayotganda: sahifa o‘zi yangilanadi, ko‘proq xotira oladi |

Ikki terminalda alohida ishlatish:

```powershell
# 1-terminal
cd D:\Projects\saramjon
npm run build:shared
npm run dev:api

# 2-terminal
cd D:\Projects\saramjon
npm run dev:web
```

## Muhit fayllari

| Fayl | Ichida | Namuna |
|---|---|---|
| `apps/api/.env` | `NODE_ENV, PORT, SUPABASE_URL, SUPABASE_SECRET_KEY, DATABASE_URL, WEB_ORIGIN, PAYMENTS_TEST_MODE, VAPID_*` | `apps/api/.env.example` |
| `apps/web/.env.local` | `NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_PAYMENTS_TEST_MODE`, demo uchun `NEXT_PUBLIC_DEMO_*` | `apps/web/.env.example` |
| `.env` (ildizda) | Faqat `docker-compose` yo‘li uchun; lokal demoga kerak emas | `.env.example` |

- `npm run env:local` birinchi ikkitasini lokal Supabase’dan o‘zi yozadi (`--force` bilan qayta yozadi).
- `demo:seed` `apps/web/.env.local` ga demo kirish sozlamalarini qo‘shadi, qolgan qatorlarga tegmaydi.
- `SUPABASE_SECRET_KEY` hech qachon `NEXT_PUBLIC_` bilan boshlanadigan o‘zgaruvchiga yozilmaydi.
- `.env` fayllari Git’ga qo‘shilmaydi.

## Lokal va internetdagi Supabase

| | Lokal (tavsiya) | Internetdagi (hosted) |
|---|---|---|
| Docker | Kerak | Kerak emas |
| Demo hisoblar | Ishlaydi | **Ishlamaydi** (ataylab taqiqlangan) |
| Email kodi | Test pochtasida ko‘rinadi | Haqiqiy SMTP kerak |
| Sozlash | `db:start`, `env:local` | [DEPLOYMENT.md](DEPLOYMENT.md) |

## Portlar band bo‘lsa

- 3000 yoki 4000 band bo‘lsa, `demo:start` o‘zi keyingi bo‘sh portni tanlaydi va manzilni ko‘rsatadi. Hech qaysi
  dasturni to‘xtatmaydi.
- Kim band qilganini ko‘rish (hech narsani o‘chirmaydi):

  ```powershell
  Get-NetTCPConnection -LocalPort 3000 -State Listen | ForEach-Object { Get-Process -Id $_.OwningProcess }
  ```

- Supabase portlari (54320–54324) boshqa Supabase loyihasi tomonidan band bo‘lsa, `db:start` xato beradi. U loyihani
  to‘xtatishdan oldin egasi bilan hal qiling yoki `supabase/config.jsonc` dagi portlarni o‘zgartirib,
  `npm run env:local -- --force` qiling (bunda `demo:seed` ni ham qayta ishga tushiring).

## Ko‘p uchraydigan xatolar

| Xabar | Yechim |
|---|---|
| `Supabase is not running on this computer` | Docker Desktop’ni oching → `npm run db:start` |
| `The local database is not ready` | `npm run db:start`, keyin `npx supabase migration up` |
| `apps/web/.env.local is missing` | `npm run env:local` |
| `Demo data is refused: ...` | `apps/api/.env` yoki terminaldagi o‘zgaruvchi lokal bo‘lmagan manzilni ko‘rsatyapti |
| Login sahifasida demo tugmalar yo‘q | `npm run demo:seed`, keyin `demo:start` ni qayta ishga tushiring (`--no-build` siz) |

## Tekshiruvlar

| Buyruq | Docker kerakmi |
|---|---|
| `npm run lint`, `npm run typecheck`, `npm test`, `npm run demo:check`, `npm run build` | Yo‘q |
| `npm run test:integration`, `npm run test:e2e`, `npm run restore-test` | Ha |
