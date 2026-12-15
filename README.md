# SARANJOM

Uy tozalash xizmatlari platformasi: mijoz buyurtma beradi, tozalovchi qabul qilib bajaradi, administrator boshqaradi.
O‘zbek va rus tillarida, telefonga o‘rnatiladigan web-ilova (PWA).

**Holat:** lokal muhitda ishlaydi. Internetga hali chiqarilmagan. SARANJOM 2.0 (yangi dizayn, uchta kabinet)
`feature/saranjom-2` shoxida; nima tekshirilgani — [test hisobotida](docs/TEST_REPORT.md).

## Imkoniyatlar

- **Mehmon:** xizmatlar va ularning tarkibi, narxlar, kalkulyator, sakkiz bosqichli buyurtma (kirish oxirida).
- **Mijoz:** boshqaruv paneli, buyurtmalar, manzillar, sevimli xizmatlar, chat, to‘lovlar, baholar, bildirishnomalar,
  profil va xavfsizlik; bajarilgan ishni tasdiqlash.
- **Tozalovchi:** takliflar, ishlar va vazifalar ro‘yxati, “oldin/keyin” rasmlari, hisobot, jadval, hududlar, xizmat
  turlari, daromad, reyting, hujjatlar.
- **Administrator:** boshqaruv paneli va grafiklar, buyurtmalar va tayinlash, mijozlar, tozalovchilar, arizalar va
  hujjatlar, katalog, narxlar, hududlar, to‘lovlar, shikoyatlar, sharhlar, chat nazorati, e’lonlar, audit, sozlamalar.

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

**Tayyor demo** (hisoblar va ma’lumotlar bilan): `npm run demo:seed`, keyin `npm run demo:start`.
To‘liq yo‘riqnoma: [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md), hisoblar:
[docs/DEMO_ACCOUNTS.md](docs/DEMO_ACCOUNTS.md). Eski lokal bazaga yangi migratsiyalar: `npx supabase migration up`.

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
frontend/        Next.js sayt (static export, PWA)
backend/         NestJS API
packages/shared  Narx, holat va validatsiya qoidalari
supabase/        Migratsiyalar, email shablonlari, lokal sozlama
e2e/             Playwright testlari
scripts/         Sozlash, admin, zaxira, namuna ma’lumot, rasm va logotip, ko‘rinish auditi
docs/            Hujjatlar
```

## Hujjatlar

- [Internetga chiqarish (GitHub, Supabase, Render)](docs/DEPLOYMENT.md) · [Email kodlari (Google Apps Script)](docs/EMAIL_APPS_SCRIPT.md) · [Internetdagi demo](docs/DEMO_HOSTED.md)
- [Arxitektura](docs/ARCHITECTURE.md) · [Rollar va ruxsatlar](docs/ROLE_PERMISSION_MATRIX.md) · [Tadqiqot va qarorlar](docs/RESEARCH.md)
- 2.0: [audit](docs/REDESIGN_AUDIT.md) · [funksional kamchiliklar](docs/FUNCTIONAL_GAP_ANALYSIS.md) · [UI/UX](docs/UI_UX_ROADMAP.md) · [reja](docs/IMPLEMENTATION_PLAN.md)
- [Test hisoboti](docs/TEST_REPORT.md) · [Xavfsizlik](docs/SECURITY.md) · [Ma’lum kamchiliklar](docs/KNOWN_ISSUES.md)
- Demo: [lokal ishga tushirish](docs/LOCAL_DEVELOPMENT.md) · [hisoblar](docs/DEMO_ACCOUNTS.md) · [qo‘llanma](docs/DEMO_USER_GUIDE.md) · [ma’lumotlar](docs/DEMO_DATA_GUIDE.md) · [tekshiruv](docs/DEMO_TEST_REPORT.md)
- [Loyiha holati](STATUS.md)
