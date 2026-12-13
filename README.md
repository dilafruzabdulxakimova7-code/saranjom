# SARANJOM

Uy tozalash xizmatlari platformasi: mijoz buyurtma beradi, tozalovchi qabul qilib bajaradi, administrator boshqaradi.
O‘zbek va rus tillarida, telefonga o‘rnatiladigan web-ilova (PWA).

**Holat:** lokal muhitda ishlaydi va testlangan. Internetga hali chiqarilmagan.

## Imkoniyatlar

- **Mehmon:** xizmatlar, narxlar, kalkulyator.
- **Mijoz:** email kodi bilan ro‘yxatdan o‘tish, manzillar, buyurtma, kuzatish, chat, rasmlar, baho, shikoyat.
- **Tozalovchi:** ariza, hudud va jadval, ishni qabul qilish/rad etish, “oldin/keyin” rasmlari, daromad.
- **Administrator:** analitika, buyurtmalar va tayinlash, foydalanuvchilar, arizalar, narx va hududlar, shikoyatlar,
  e’lonlar, sozlamalar, audit jurnali.

## Tez boshlash

Node.js 24 va Docker Desktop kerak.

```powershell
npm install
npm run db:start      # lokal Supabase
npm run env:local     # .env fayllari
npm run build:shared
npm run dev:api       # 1-terminal
npm run dev:web       # 2-terminal → http://localhost:3000
```

Emaildagi kodlar: http://127.0.0.1:54324 . Admin tayinlash: `npm run make-admin -- siz@example.com`.

## Tekshiruvlar

| Buyruq | Nima qiladi |
|---|---|
| `npm run lint` / `npm run typecheck` | Kod sifati |
| `npm test` | Unit testlar |
| `npm run test:integration` | API + haqiqiy lokal baza, auth, email kodi, RLS |
| `npm run build` keyin `npm run test:e2e` | Brauzerda to‘liq yo‘llar |
| `npm run restore-test` | Zaxira nusxadan tiklanishini sinash |

## Papkalar

```
apps/web         Next.js sayt (static export, PWA)
apps/api         NestJS API
packages/shared  Narx, holat va validatsiya qoidalari
supabase/        Migratsiyalar, email shablonlari, lokal sozlama
e2e/             Playwright testlari
scripts/         Sozlash, admin, zaxira
docs/            Hujjatlar
```

## Hujjatlar

- [Internetga chiqarish (GitHub, Supabase, Render, SMTP)](docs/DEPLOYMENT.md)
- [Arxitektura](docs/ARCHITECTURE.md) · [Tadqiqot va qarorlar](docs/RESEARCH.md)
- [Test hisoboti](docs/TEST_REPORT.md) · [Xavfsizlik](docs/SECURITY.md) · [Ma’lum kamchiliklar](docs/KNOWN_ISSUES.md)
- [Loyiha holati](STATUS.md)
