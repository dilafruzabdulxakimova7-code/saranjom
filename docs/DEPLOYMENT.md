# SARANJOM’ni internetga chiqarish — bosqichma-bosqich

Bu qo‘llanma dasturchi bo‘lmagan odam uchun ham yozilgan. Hammasi bepul tariflarda ishlaydi.
Taxminan 45–60 daqiqa oladi.

> **Eng muhim qoida.** Parol, `sb_secret_...` kalit, baza ulanish satri va SMTP parolini **hech qachon**
> chatga, GitHub’ga yoki skrinshotga qo‘ymang. Ular faqat Supabase/Render dashboard’iga yoki
> kompyuteringizdagi `.env` faylga yoziladi. `.env` fayllar git’ga tushmaydi (`.gitignore`).

## Nima qayerda ishlaydi

| Qism | Xizmat | Vazifasi |
|---|---|---|
| Sayt (ko‘rinadigan qism) | Render **Static Site** | Uxlamaydi, tez ochiladi |
| API (server) | Render **Web Service**, Free | 15 daqiqa jimlikdan keyin uxlaydi, uyg‘onishi ~1 daqiqa |
| Baza, login, rasmlar | **Supabase** Free | 1 hafta faoliyat bo‘lmasa to‘xtatib qo‘yadi |
| Kod va avtomatik tekshiruv | **GitHub** | Har push’da testlar ishlaydi |
| Email kodlari | Supabase + Google Apps Script (yoki SMTP) | Ro‘yxatdan o‘tish kodi |

Bepul tarif 24/7 kafolat bermaydi. Haqiqiy mijozlar bilan ishlashdan oldin [KNOWN_ISSUES.md](KNOWN_ISSUES.md) ni o‘qing.

---

## 1. GitHub

1. https://github.com da hisob oching.
2. Repozitoriy: https://github.com/dilafruzabdulxakimova7-code/saranjom
3. Kompyuteringizda `D:\Projects\saramjon` papkasida terminal oching:

```powershell
git remote -v                     # origin yuqoridagi manzil bo‘lishi kerak
git push -u origin main develop feature/saranjom-2
```

Birinchi push’da brauzer ochilib, GitHub’ga kirishni so‘raydi.

4. GitHub’da **Actions** bo‘limini oching. `CI` ishga tushadi: yashil belgi = hamma tekshiruv o‘tdi.

**Branch qoidasi:** `main` — internetdagi versiya. `develop` — ishlanayotgan versiya.
Yangi ish `feature/...`, xato tuzatish `fix/...` shoxida qilinadi.

---

## 2. Supabase loyihasi

1. https://supabase.com → **New project**.
   - Name: `saranjom`
   - Database Password: **Generate a password** bosing va parol menejeriga saqlang.
   - Region: **Central EU (Frankfurt)** (API ham Frankfurtda turadi).
   - Plan: **Free**.
2. Loyiha tayyor bo‘lguncha 2 daqiqa kuting.
3. **Project Reference ID** ni toping: **Project Settings → General**.

### 2.1. Baza jadvallarini yaratish

Loyiha papkasida:

```powershell
npx supabase login
npx supabase link --project-ref SIZNING_PROJECT_REF
npx supabase db push
```

`link` baza parolini so‘raydi. `db push` bajariladigan migratsiyalarni (hozir 5 ta) ko‘rsatadi — `Y` bosing.

Tekshirish: Supabase’da **Table Editor** → `services` jadvalida 5 ta xizmat, `areas` da 12 ta hudud bo‘lishi kerak.
**Storage** bo‘limida `booking-photos` bucket (Private) paydo bo‘ladi.

### 2.2. Kalitlarni qayerdan olish

| Nima | Qayerda | Maxfiymi |
|---|---|---|
| Project URL (`https://xxxx.supabase.co`) | **Project Settings → Data API** | Yo‘q |
| Publishable key (`sb_publishable_...`) | **Project Settings → API Keys** | Yo‘q (saytga qo‘yiladi) |
| Secret key (`sb_secret_...`) | **Project Settings → API Keys** | **HA** — faqat API’ga |
| Session pooler satri | Yuqoridagi **Connect** tugmasi → **Session pooler** | **HA** |

Session pooler satri shunday ko‘rinadi:
`postgresql://postgres.PROJECT_REF:[PAROL]@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`

`[PAROL]` o‘rniga 1-qadamdagi parolni qo‘ying. Parolda `@ : / ? #` kabi belgilar bo‘lsa, ularni
URL-kodlash kerak — osonroq yo‘l: **Project Settings → Database → Reset password** bilan faqat harf va
raqamli uzun parol tanlang.

> **“Direct connection” satrini ishlatmang:** u faqat IPv6’da ishlaydi, Render esa IPv6’ga chiqa olmaydi.

### 2.3. Email yuborish — shart

**Tanlangan yo‘l: Google Apps Script** — [EMAIL_APPS_SCRIPT.md](EMAIL_APPS_SCRIPT.md). Shunda quyidagi SMTP
bo‘limi va 2.4 dagi shablonlar kerak bo‘lmaydi. SMTP — zaxira yo‘l:

Supabase’ning o‘z pochtasi faqat loyiha a’zolariga va soatiga 2 ta xat yuboradi. Mijozlarga kod borishi
uchun o‘z SMTP’ingizni ulang. Ikki yo‘ldan birini tanlang.

**A) Gmail (domeningiz bo‘lmasa, eng oson)**
1. Google hisobingizda **2-bosqichli tasdiqlash**ni yoqing.
2. https://myaccount.google.com/apppasswords → nom: `saranjom` → 16 belgili parol chiqadi.
3. Supabase: **Authentication → Emails → SMTP Settings → Enable custom SMTP**:
   - Sender email: Gmail manzilingiz · Sender name: `SARANJOM`
   - Host: `smtp.gmail.com` · Port: `465`
   - Username: Gmail manzilingiz · Password: 16 belgili ilova paroli
4. **Save**.

Cheklov: kuniga taxminan 500 ta xat. Sinov va kichik boshlanish uchun yetadi.

**B) Brevo yoki Resend (domeningiz bo‘lsa, ishonchliroq)**
Xizmatda domeningizni tasdiqlang (ular bergan DNS yozuvlarini qo‘shasiz), SMTP kalit oling va
yuqoridagi oynaga ularning host/port/login/parolini yozing. Domensiz yuborilgan xatlar ko‘proq spamga tushadi.

### 2.4. Auth sozlamalari

1. **Authentication → Sign In / Providers → Email:**
   - **Confirm email: yoqilgan**
   - Email OTP length: `6`
   - Email OTP expiration: `600` soniya (10 daqiqa)
   - Minimum password length: `8`, talab: harf va raqam
2. **Authentication → Emails → Templates** (SMTP ulangandan keyin tahrirlanadi). Uchta shablonga
   loyihadagi fayllarning **butun matnini** nusxalang:

| Supabase shabloni | Fayl | Sarlavha (Subject) |
|---|---|---|
| Confirm sign up | `supabase/templates/confirmation.html` | SARANJOM: tasdiqlash kodi |
| Reset password | `supabase/templates/recovery.html` | SARANJOM: parolni tiklash kodi |
| Magic link | `supabase/templates/magic_link.html` | SARANJOM: kirish kodi |

   Shablonda `{{ .Token }}` qolishi shart — kod shu yerga qo‘yiladi.
3. **Authentication → Rate Limits:** “emails sent” qiymatini ehtiyojga qarab belgilang (boshlanishda 30–100/soat).
4. **Authentication → URL Configuration → Site URL:** saytingiz manzili (3-qadamdan keyin to‘g‘rilang).

---

## 3. Render

1. https://render.com → **GitHub bilan** ro‘yxatdan o‘ting. Karta **shart emas**; Free tarifda qoling.
2. **New → Blueprint** → `saranjom` repozitoriysini tanlang. Render `render.yaml` ni o‘qib,
   ikkita xizmat ko‘rsatadi: `saranjom-web` va `saranjom-api`.
3. So‘ralgan qiymatlarni kiriting:

**saranjom-web** (bular ochiq qiymatlar):

| Kalit | Qiymat |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://saranjom-api.onrender.com` |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` |

**saranjom-api** (bular maxfiy):

| Kalit | Qiymat |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SECRET_KEY` | `sb_secret_...` |
| `DATABASE_URL` | Session pooler satri |
| `WEB_ORIGIN` | `https://saranjom-web.onrender.com` (oxirida `/` **bo‘lmasin**) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | pastga qarang (ixtiyoriy) |
| `VAPID_SUBJECT` | `mailto:siznikingiz@example.com` |
| `DATABASE_CA_CERT` | Supabase → Project Settings → Database → SSL Configuration’dan sertifikatni yuklab, matnini to‘liq qo‘ying. Bo‘sh qolsa ham ishlaydi, lekin server bazaning haqiqiyligini tekshirmaydi |
| `SUPABASE_JWT_SECRET` | bo‘sh qoldiring |

4. **Apply**. Birinchi build 5–10 daqiqa.
5. Har bir xizmat sahifasidagi **haqiqiy manzilni** tekshiring. Nom band bo‘lsa, Render manzilga qo‘shimcha
   harf qo‘shadi. Unda `NEXT_PUBLIC_API_URL` va `WEB_ORIGIN` ni **Environment** bo‘limida to‘g‘rilang va
   `saranjom-web` uchun **Manual Deploy → Clear build cache & deploy** qiling
   (sayt manzillarni build paytida ichiga yozib oladi).
6. Tekshirish: `https://saranjom-api.onrender.com/health/ready` → `{"status":"ok"...}` chiqishi kerak.

**Push xabarlar kaliti (ixtiyoriy):** kompyuterda `npm run vapid` ni ishga tushiring va chiqqan ikki
qatorni to‘g‘ridan-to‘g‘ri Render’ga yozing.

Shundan keyin `main` ga har push: GitHub testlari o‘tsa, Render o‘zi yangilaydi.

---

## 4. Birinchi administrator

1. Saytda oddiy foydalanuvchi sifatida ro‘yxatdan o‘ting va emaildagi kodni kiriting.
2. Supabase → **SQL Editor** → email’ni o‘zingiznikiga almashtirib ishga tushiring:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'siz@example.com');
```

3. Saytdan chiqib, qayta kiring. Yuqorida **Boshqaruv paneli** paydo bo‘ladi.

Keyin admin panelda: aloqa ma’lumotlarini (**Sozlamalar**) va narxlarni (**Xizmat va narxlar**) o‘zingiznikiga
o‘zgartiring. Boshlang‘ich narxlar namuna xolos.

---

## 5. Sinab ko‘rish ro‘yxati

- [ ] Telefonda sayt ochiladi, “Bosh ekranga qo‘shish” ishlaydi
- [ ] Yangi email bilan ro‘yxatdan o‘tish: kod keldi (spam papkasini ham qarang)
- [ ] Buyurtma berildi va kabinetda ko‘rindi
- [ ] Ikkinchi hisob tozalovchi arizasini yubordi, admin tasdiqladi
- [ ] Tozalovchi ishni qabul qildi, rasm yukladi, chatda yozdi, yakunladi
- [ ] Mijoz baho qo‘ydi

---

## 6. Zaxira nusxa va tiklash

Bepul Supabase **avtomatik zaxira qilmaydi**. Haftada kamida bir marta (Docker Desktop yoqilgan holda):

```powershell
$env:DATABASE_URL = Read-Host "Session pooler satri"
$env:SUPABASE_URL = Read-Host "Project URL"
$env:SUPABASE_SECRET_KEY = Read-Host "Secret key"
npm run backup -- --photos
```

Natija `backups/<sana>/` papkasida. Unda **shaxsiy ma’lumotlar** bor: ishonchli joyda saqlang, hech kimga yubormang.

**Tiklash (yangi Supabase loyihasiga):** avval 2.1-qadamni bajaring (`db push`), keyin:

```powershell
psql "YANGI_SESSION_POOLER_SATRI" --single-transaction -v ON_ERROR_STOP=1 `
  -c "set session_replication_role = replica" `
  -c "truncate public.services, public.service_extras, public.areas, public.system_settings cascade" `
  -f backups/SANA/data.sql
```

Rasmlarni `backups/<sana>/photos/` dan `booking-photos` bucket’iga, hujjatlarni `documents/` dan `cleaner-documents`
bucket’iga xuddi shu papka nomlari bilan yuklang.

Zaxiradan tiklash lokal muhitda `npm run restore-test` bilan sinaladi.

---

## 7. Kuzatuv

- **Uptime:** https://uptimerobot.com kabi bepul xizmatda `…/health` manzilini kuzating. Juda tez-tez
  so‘rasangiz API uxlamaydi va Render’ning oylik 750 soatlik limiti sarflanadi.
- **Supabase to‘xtab qolmasligi:** GitHub → **Settings → Secrets and variables → Actions → Variables** →
  `API_URL` = API manzili. `keepalive` workflow haftada 2 marta bazaga tegib turadi.
- **Xatolar:** Render → `saranjom-api` → **Logs**. Supabase → **Logs**.
- **Orqaga qaytarish (rollback):** Render → xizmat → **Events** → oldingi muvaffaqiyatli deploy → **Rollback**.
  Baza migratsiyasi orqaga qaytmaydi, shuning uchun migratsiyadan oldin zaxira oling.
- **Pul sarflanmasligi:** Render’da faqat **Free** instance, Supabase’da **Free** plan. Karta qo‘shmasangiz,
  hisobdan pul yechilmaydi.

---

## 8. O‘z serveringiz (VPS) — ixtiyoriy

Docker o‘rnatilgan Linux serverda:

```bash
cp .env.example .env                                  # domenlarni yozing
cp apps/api/.env.example apps/api/.env.production     # qiymatlarni to‘ldiring, NODE_ENV=production
# apps/web/.env.local ni to‘ldiring (NEXT_PUBLIC_API_URL=https://api.domeningiz)
npm ci && npm run build
docker compose up -d --build
```

Ikkala domen ham serverga yo‘naltirilgan bo‘lsa, Caddy HTTPS sertifikatini o‘zi oladi.

---

## 9. Lokal ishga tushirish (kompyuterda sinash)

Kerak: Node.js 24, Docker Desktop.

```powershell
npm install
npm run db:start        # lokal Supabase (birinchi marta image yuklaydi)
npm run env:local       # .env fayllarini avtomatik yaratadi
npm run build:shared
npm run dev:api         # 1-terminal
npm run dev:web         # 2-terminal  →  http://localhost:3000
```

Lokal emaillar haqiqiy pochtaga bormaydi: http://127.0.0.1:54324 da ko‘rinadi.
