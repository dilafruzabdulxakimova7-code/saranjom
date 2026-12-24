# SARANJOM — uy tozalash platformasi

Mijoz uy tozalashni onlayn buyurtma qiladi, hududdagi tekshirilgan tozalovchi qabul qiladi, administrator hammasini boshqaradi.
Til: **o'zbekcha / ruscha**, telefonga mos (PWA). Demo ma'lumotlar bilan keladi.

**Texnologiyalar:** Python 3.12 · Starlette + Uvicorn · SQLite (Supabase Storage'ga zaxira) · vanilla JS (SPA) · Docker · Render · Supabase · GitHub.

## Imkoniyatlar
- **Mijoz:** rasmli 4 bosqichli buyurtma ustasi (narx darhol, sana/vaqt tugmalari), **jonli kuzatuv** (holat chizig‘i, tozalash ro‘yxati, oldin/keyin suratlari), chek (chop etish), qayta buyurtma, manzillar (xaritada nuqta), **tozalovchini xaritada kuzatish**, to‘lovlar tarixi, shartnoma va dalolatnoma, bekor qilish (shartnomadagi shartlar bo‘yicha), baho, shikoyat, chat, boshlash yo‘riqnomasi, oylik xarajat.
- **Tozalovchi:** ariza va hujjat yuklash → administrator tasdiqlaydi → hududdagi takliflar → qabul qilish (ikki kishi bossa faqat bittasi yutadi) → boshlash, **tozalash ro‘yxatini belgilash va surat yuklash**, yakunlash; haftalik **jadval**, **daromad** tahlili, **daraja** (Yangi → Brilliant), sharhlar va baholar taqsimoti, yo‘lda **joylashuv ulashish**, platforma bilan **hisob-kitob**, hamkorlik shartnomasi.
- **Administrator:** panel (harakat talab qiladigan ishlar, so‘nggi voqealar), **tahlil** (talab xaritasi, voronka, reyting, davrlar solishtiruvi), CSV hisobot, buyurtmalar (tozalovchi tayinlash), foydalanuvchilar, arizalar va hujjatlar, katalog (xizmat/qo‘shimcha/tuman, uch tilda), sozlamalar, sharhlar, shikoyatlar, to‘lovlar, audit jurnali, **jonli xarita**, tozalovchilar bilan **hisob-kitob**, shartnomalar va rekvizitlar.
- **Hamma uchun:** uch til (o‘zbek, rus, ingliz), light/dark mavzu, **shisha (glass) dizayn** va har rolga o‘z rangi, **Ctrl+K** buyruqlar paneli, **batafsil panellar** (har ko‘rsatkich, diagramma ustuni, jadval qatori bosilganda yon panel ochiladi), o‘rnatiladigan **PWA** (`/app` sahifasida yuklab olish yo‘riqnomasi, offlayn qobiq), jonli **narx kalkulyatori**. Telefonda suzuvchi pastki menyu + to‘liq ekranli bo‘limlar oynasi, planshetda ikonkali yon panel.
- **Xavfsizlik:** scrypt parol va mashhur parollarni rad etish, httpOnly cookie sessiya (serverda bekor qilinadi, qurilmalar ro‘yxati), **passkey (WebAuthn)**, email kodi (OTP), CSRF sarlavhasi, CSP, tezlik cheklovlari, narx faqat serverda hisoblanadi, manzil/telefon/suratlar faqat tegishli ishtirokchilarga ko‘rinadi, shaxsiy ma’lumot keshlanmaydi.

**Sozlamalar** (admin): 12 ta kategoriya (umumiy, aloqa, buyurtma qoidalari, komissiya, tozalovchilar, bildirishnomalar, xarita, shartnomalar, kontent, katalog, tizim holati, jurnal) — har biri serverda haqiqatan qo‘llanadi (texnik ishlar rejimi, e’lon paneli, bekor qilish foizi, komissiya, ro‘yxatdan o‘tishni yopish, shartlar matni…). Har foydalanuvchida ham o‘z sozlamalari: profil, xavfsizlik, qurilmalar, bildirishnomalar, ko‘rinish, ilova, maxfiylik (ma’lumotni yuklab olish).

Namoyish uchun: `docs/DEMO_GUIDE.md`. Hujjatlar: `docs/` (hisobotlar, `docs/RELEASE_CHECKLIST.md` — jonli saytga chiqarish ro‘yxati). Brauzer tekshiruvlari: `e2e/README.md`.

## Lokal ishga tushirish
```bash
cd backend
python -m venv .venv && source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
python -m scripts.seed --reset                            # demo ma'lumotlar
uvicorn app.main:app --reload                             # http://localhost:8000
python -m pytest -q                                       # testlar
```
Demo hisoblar (parol hammasiga: `Saranjom-2026`): `admin@saranjom.uz`, `malika@saranjom.uz` va `aziz@saranjom.uz` (mijozlar), `nodira@saranjom.uz` va `gulnora@saranjom.uz` (tozalovchilar), `dilnoza@saranjom.uz` (ariza kutmoqda). Qolgan demo hisoblar (`jasur@`, `elena@`, `john@`, `sardor@`, `marina@`) va sinash ssenariysi: `docs/DEMO_GUIDE.md` yoki saytdagi **Qo‘llanma** (`/demo`).

Parol ochiq, shuning uchun jonli saytda (`APP_ENV=production`, `DEMO_MODE=1`) demo hisoblar asosiy bazada emas, **alohida demo bazada** (qum maydoni) ishlaydi: haqiqiy ma'lumotga yetib bo'lmaydi. Kirish oynasida tayyor hisoblar ko'rinadi. Asosiy bazadagi shu parolli hisoblar bloklanadi.

## Joylash: GitHub → Supabase → Render
1. **GitHub:** kodni repoga push qiling (`.env` hech qachon yuklanmaydi — `.gitignore` himoya qiladi).
2. **Supabase** (ma'lumotlar Render qayta ishga tushganda yo'qolmasligi uchun):
   1. supabase.com → New project.
   2. Storage → New bucket: `saranjom-data` (**Private**).
   3. SQL Editor'da `backend/scripts/supabase_users.sql` faylini bir marta ishga tushiring (foydalanuvchilar ro'yxatini panelda ko'rish uchun).
   4. Project Settings → API: `Project URL` va `service_role` kalitini nusxalang. **Kalitni chatga, GitHub'ga yoki faylga yozmang** — faqat Render env'ga.
3. **Render:** New → Blueprint → shu repo (`render.yaml` o'qiladi). Env qiymatlari:

| O'zgaruvchi | Qiymat |
|---|---|
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_SERVICE_KEY` | service_role kaliti |
| `ADMIN_EMAILS` | admin emaili (masalan `dilafruzabdulxakimova7@gmail.com`) |
| `ADMIN_PASSWORD` | admin paroli (kamida 8 belgi, katta+kichik harf+raqam) |
| `PUBLIC_URL` | Render bergan manzil (`https://saranjom.onrender.com`) |
| `SEED_DEMO` | `0`. Hostingda demo ma'lumot kerak bo'lsa `1` va shaxsiy `SEED_PASSWORD` (README'dagi parol qabul qilinmaydi) |
| `DEMO_MODE` | `1` = sinov karta bilan to'lov ishlaydi; haqiqiy mijozlar kelganda `0` |
| `EMAIL_RELAY_URL`, `EMAIL_RELAY_TOKEN` | ixtiyoriy: `backend/scripts/gmail_relay.gs` (parolni tiklash va ro'yxatdan o'tish kodi uchun) |
| `TRUSTED_PROXY_HOPS` | `1` (`render.yaml`da berilgan): proksi soni. Mijoz IP’si `X-Forwarded-For`ning o‘ngdan shu yozuvidan olinadi; `0` bo‘lsa sarlavhaga ishonilmaydi (proksi ortida hamma foydalanuvchi bitta IP bo‘lib qoladi). **Joylagandan keyin tekshiring** — `docs/RELEASE_CHECKLIST.md` |
| `REQUIRE_EMAIL_CODE` | `auto` (standart): email sozlangan bo'lsa ro'yxatdan o'tishda kod so'raladi. Xat yetib bormasa hech kim ro'yxatdan o'ta olmaydi — unda `0` |

4. Birinchi ishga tushishdan keyin `https://<manzil>/api/health` da `"storage": "supabase"` ko'rinishi kerak. Render free xizmat 15 daqiqa harakatsizlikdan keyin uxlaydi — birinchi so'rov ~30 soniya kutadi, ma'lumotlar saqlanib qoladi.
5. Supabase sozlangan bo'lib, zaxirani o'qib bo'lmasa (tarmoq uzilishi, noto'g'ri kalit), server **ataylab ishga tushmaydi** — aks holda bo'sh baza zaxira ustiga yozilib ketardi. Render logini tekshiring.

## Tuzilma
```
backend/app/   config, db, security, pricing, persist (Supabase zaxira), usersync, routes/{auth,public,bookings,account,admin,tracking,billing,contracts}
backend/tests/ avtomatik testlar
backend/scripts/ seed.py, create_admin.py, supabase_users.sql, gmail_relay.gs
frontend/      index.html, css/, js/ (views-*.js bo'limlari kerak bo'lganda yuklanadi; i18n-*.js faqat tanlangan til), sw.js, manifest
```
