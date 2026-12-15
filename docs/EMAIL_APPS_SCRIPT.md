# Email kodlari Google Apps Script orqali

Supabase kodni yaratadi → bazadagi `send_auth_email` funksiyasi uni sizning Google skriptingizga yuboradi →
skript Gmail’ingizdan xat jo‘natadi. SMTP sozlash kerak emas, Render serveri ham qatnashmaydi
(u uxlab qolsa ham kod boradi).

Cheklov: oddiy Gmail hisobida kuniga **100 ta xat**. Ko‘proq kerak bo‘lsa SMTP yoki pochta xizmatiga o‘ting
([DEPLOYMENT.md](DEPLOYMENT.md), 2.3).

> `SECRET` va skript manzilini chatga, GitHub’ga yoki skrinshotga qo‘ymang.

## 1. Skript (script.google.com)

1. Xat yuboradigan Gmail bilan https://script.google.com ga kiring → **New project**, nomi `SARANJOM email`.
2. `Code.gs` ichini o‘chirib, loyihadagi `scripts/google-apps-script/Code.gs` faylining hammasini qo‘ying, saqlang.
3. Tepadagi ro‘yxatdan `setup` ni tanlab **Run** bosing. Google ruxsat so‘raydi → hisobingizni tanlang.
   “Google hasn’t verified this app” chiqsa: **Advanced → Go to SARANJOM email** (bu o‘zingizning skriptingiz).
4. Pastdagi **Execution log** da `SECRET: ...` chiqadi. Qiymatni vaqtincha saqlab qo‘ying.
5. `testEmail` ni tanlab **Run** bosing: o‘z pochtangizga `123456` kodli xat kelishi kerak.
6. **Deploy → New deployment →** turi **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
7. **Deploy** → **Web app URL** ni (`.../exec` bilan tugaydi) nusxalang.

“Anyone” xavfsiz: `SECRET` ni bilmagan so‘rov `forbidden` javobini oladi.
Kodni o‘zgartirsangiz: **Deploy → Manage deployments → tahrirlash → Version: New version** (manzil o‘zgarmaydi).

## 2. Supabase

Avval `npx supabase db push` bajarilgan bo‘lsin. **SQL Editor** da (ikkala qiymatni o‘zingiznikiga almashtiring):

```sql
select vault.create_secret('WEB_APP_URL', 'email_script_url');
select vault.create_secret('SECRET_QIYMATI', 'email_script_secret');
```

Keyin **Authentication → Hooks → Add hook → Send Email**: turi **Postgres**, schema `public`,
funksiya `send_auth_email` → saqlang va yoqing.

**Authentication → Sign In / Providers → Email:** Confirm email yoqilgan, OTP length `6`, expiration `600`.
**Authentication → Rate Limits:** “emails sent” ni soatiga 30 qiling.

## 3. Tekshirish

Saytda yangi email bilan ro‘yxatdan o‘ting. Xat kelmasa (spam papkasini ham qarang), SQL Editor’da:

```sql
select created, status_code, error_msg, content from net._http_response order by created desc limit 5;
```

- `200` yoki `302` — so‘rov Google’ga yetgan. Skript muharririda **Executions** bo‘limini qarang.
- `401` / `403` — Deploy’da “Who has access: Anyone” tanlanmagan.
- Jadval bo‘sh — Hook yoqilmagan.

Vault qiymatini almashtirish: **Project Settings → Vault** (yoki Integrations → Vault) bo‘limida.
