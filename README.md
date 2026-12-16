# SARANJOM — uy tozalash platformasi

Mijoz uy tozalashni onlayn buyurtma qiladi, hududdagi tekshirilgan tozalovchi qabul qiladi, administrator hammasini boshqaradi.
Til: **o'zbekcha / ruscha**, telefonga mos (PWA). Demo ma'lumotlar bilan keladi.

**Texnologiyalar:** Python 3.12 · Starlette + Uvicorn · SQLite (Supabase Storage'ga zaxira) · vanilla JS (SPA) · Docker · Render · Supabase · GitHub.

## Imkoniyatlar
- **Mijoz:** 4 bosqichli buyurtma (narx darhol hisoblanadi), manzillar, bekor qilish (50% qaytarish qoidasi), tasdiqlash, baho, shikoyat, chat.
- **Tozalovchi:** ariza → administrator tasdiqlaydi → hududdagi takliflar → qabul qilish (bir vaqtda ikki kishi bossa faqat bittasi yutadi) → boshlash/yakunlash, daromad, profil, hududlar.
- **Administrator:** panel va grafik, buyurtmalar (tozalovchi tayinlash), foydalanuvchilar (bloklash/rol), arizalar, katalog (xizmat/qo'shimcha/tuman narxlari), sozlamalar (komissiya), sharhlar, shikoyatlar, to'lovlar, audit jurnali.
- **Xavfsizlik:** scrypt parol, httpOnly cookie sessiya (serverda bekor qilinadi), CSRF sarlavhasi, CSP, tezlik cheklovlari, narx faqat serverda hisoblanadi, manzil/telefon faqat qabul qilgan tozalovchiga ko'rinadi.

## Lokal ishga tushirish
```bash
cd backend
python -m venv .venv && source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
python -m scripts.seed --reset                            # demo ma'lumotlar
uvicorn app.main:app --reload                             # http://localhost:8000
python -m pytest -q                                       # testlar
```
Demo hisoblar (parol hammasiga: `Saranjom-2026`): `admin@saranjom.uz`, `malika@saranjom.uz` va `aziz@saranjom.uz` (mijozlar), `nodira@saranjom.uz` va `gulnora@saranjom.uz` (tozalovchilar), `dilnoza@saranjom.uz` (ariza kutmoqda).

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
| `SEED_DEMO` / `DEMO_MODE` | `1` = demo ma'lumot va demo hisoblar; haqiqiy ishga o'tganda `0` |
| `EMAIL_RELAY_URL`, `EMAIL_RELAY_TOKEN` | ixtiyoriy: `backend/scripts/gmail_relay.gs` (parolni tiklash xati uchun) |

4. Birinchi ishga tushishdan keyin `https://<manzil>/api/health` da `"storage": "supabase"` ko'rinishi kerak. Render free xizmat 15 daqiqa harakatsizlikdan keyin uxlaydi — birinchi so'rov ~30 soniya kutadi, ma'lumotlar saqlanib qoladi.

## Tuzilma
```
backend/app/   config, db, security, pricing, persist (Supabase zaxira), usersync, routes/{auth,public,bookings,account,admin}
backend/tests/ 38 ta avtomatik test
backend/scripts/ seed.py, create_admin.py, supabase_users.sql, gmail_relay.gs
frontend/      index.html, css/, js/ (views-*.js, i18n-ru.js), sw.js, manifest
```
