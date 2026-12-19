# Brauzer (E2E) tekshiruvlari

Haqiqiy Chromium'da, **lokal** serverga qarshi ishlaydigan skriptlar. Ilovaning o‘ziga bog‘liq emas, shuning uchun `package.json` yo‘q; Playwright alohida o‘rnatiladi.

```powershell
# 1) bir marta (bu papkadan tashqarida yoki global):
npm i -D playwright ; npx playwright install chromium

# 2) lokal demo serverni ishga tushiring (demo ma'lumot bilan; BAZA vaqtinchalik papkada bo'lsin)
cd backend
$env:DATA_DIR="$env:TEMP\saranjom_e2e"; $env:APP_ENV="development"; $env:SEED_DEMO="1"; $env:DEMO_MODE="1"
.venv\Scripts\python.exe -m uvicorn app.main:app --port 8765

# 3) boshqa oynada (Playwright boshqa joyda bo'lsa PLAYWRIGHT_PATH ni bering):
cd e2e
node progress.js
```

| Skript | Nimani tekshiradi |
|---|---|
| `progress.js` | Jonli tozalash ro‘yxati, oldin/keyin suratlari, mijoz sahifasining o‘zi yangilanishi, chek, qayta buyurtma (20) |
| `wizard.js` | Buyurtma ustasi boshidan oxirigacha (`W=390 L=uz node wizard.js` — telefon va til) (10) |
| `palette.js` | Ctrl+K paneli: klaviatura, admin qidiruvi, til almashtirish (11) |
| `passkey.js` | Haqiqiy WebAuthn: virtual autentifikator bilan qo‘shish, kirish, o‘chirish (13) — `BASE=http://localhost:8765` |
| `pwa.js` | Service worker, o‘rnatish xatolari yo‘qligi, offlayn, API keshlanmasligi (9) — `localhost` kerak |
| `dashboards.js` | Uch rol paneli: sevimlilar, mavjudlik, diagramma, CSV hisobot (38) |
| `applicant.js` | Arizachi: hujjat yuklash, admin ko‘rishi, rad etish, qayta topshirish (16) |
| `auth.js` | Kirish/ro‘yxatdan o‘tish/parolni tiklash/OTP/sessiyalar (40) — serverni `REQUIRE_EMAIL_CODE=1` bilan ishga tushiring |
| `i18n-crawl.js` | `node i18n-crawl.js en 1280` — barcha sahifani tilda ochib, tarjimasiz matn qidiradi |
| `responsive-audit.js` | `WIDTHS=320,...,1920 UILANG=uz THEME=light node responsive-audit.js` — gorizontal skroll, kesilgan matn, kichik tugmalar, kontrast |
| `drawers.js` | Batafsil yon panellar: KPI, diagramma ustuni, issiqlik xaritasi, voronka, odam profili, to‘lovlar/audit/tozalovchilar qatori, klaviatura, fokus, telefonda pastki oyna (28) |
| `settings.js` | Admin sozlamalari (10 kategoriya, saqlash, o‘zgartirilmagan o‘zgarishlar ogohlantirishi, e’lon paneli, texnik ishlar) va foydalanuvchi sozlamalari (35) |
| `performance.js` | Sahifa og‘irligi, LCP, CLS |
| `layout-audit.js` | `WIDTHS=360,1280 LANGS=uz,ru ROLES=admin node layout-audit.js` — matn qutisidan chiqishi va bloklar ustma-ust tushishi (hamma rol, sahifa, til, kenglik) |
| `tracking.js` | Xarita va joylashuv: demo yurish mijoz va admin xaritasida ko‘rinishi, manzil nuqtasini belgilash, shartnoma chop etish ko‘rinishi |
| `sidebar.js` | Menyuni yig‘ish: faol bo‘lim belgisi, maslahat yozuvi, planshet o‘lchami, past ekran (42) |

**Eslatma:** server xotirasidagi tezlik cheklovlari (masalan, soatiga 30 ta surat yuklash) qayta-qayta ishga tushirilganda to‘lib qoladi — `progress.js` ketma-ket ko‘p marta yurgizilsa, serverni qayta ishga tushiring. `BLOCK_SW=1` service workerni o‘chirib ishlatadi.

Skrinshotlar `e2e/out/` ga yoziladi (git’ga kirmaydi). Skriptlar faqat **demo akkauntlar** va **lokal** ma’lumot bilan ishlaydi; jonli saytga qarshi ishlatmang.
