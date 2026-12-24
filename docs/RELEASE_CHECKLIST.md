# Jonli saytga chiqarish ro‘yxati

Bu ro‘yxat **egasi** uchun. Kod hozircha GitHub’ga push qilinmagan va Render’ga joylanmagan; hamma tekshiruv lokal serverda, demo ma’lumot bilan o‘tkazilgan (`docs/QA_FINAL_REPORT.md`). Maxfiy qiymatlar (kalit, parol, token) chatga yoki repoga yozilmaydi — faqat Render → Environment yoki lokal `.env` ga.

Admin panelida **Sozlamalar → Tizim va xavfsizlik** sahifasi quyidagi punktlarning ko‘pini jonli tekshiradi (maxfiy qiymatni ko‘rsatmaydi, faqat “sozlangan / yo‘q”).

## 0. Boshlashdan oldin
- [ ] Supabase → Storage → `saranjom-data` → `db/app.db` ni yuklab, zaxira qilib qo‘ying (jonli bazani yangi kod buzmasligi uchun; eski bazani yangilash migratsiyasi haqiqiy eski bazada sinalgan, lekin zaxira baribir kerak).
- [ ] Branch `release/saranjom-glass` ni ko‘rib chiqing, o‘zgarishlarni commit qiling. (Men commit/push qilmadim.)

## 1. Render muhiti (Environment)
| O‘zgaruvchi | Qiymat | Izoh |
|---|---|---|
| `APP_ENV` | `production` | `render.yaml`da bor |
| `SECRET_KEY` | avtomatik | `render.yaml` yaratadi |
| `SEED_DEMO` | `0` | Haqiqiy saytda ochiq parolli demo hisoblar bo‘lmasin |
| `DEMO_MODE` | `0` | Haqiqiy mijozlar kelganda. `1` = sinov karta bilan to‘lov va kirish sahifasida demo tugmalari. Qaror — egasiniki |
| `ADMIN_EMAILS`, `ADMIN_PASSWORD` | o‘zingizniki | Parol uzun va shaxsiy; Admin faqat shu server mexanizmi bilan tayinlanadi |
| `PUBLIC_URL` | `https://…` | Passkey, havolalar va Open Graph uchun **majburiy HTTPS** |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` | Supabase | `service_role` kaliti **faqat** Render’da, frontendga chiqmaydi |
| `EMAIL_RELAY_URL`, `EMAIL_RELAY_TOKEN` | Gmail Apps Script | Parolni tiklash va ro‘yxatdan o‘tish kodi uchun |
| `REQUIRE_EMAIL_CODE` | `auto` | Xat yetib bormasa hech kim ro‘yxatdan o‘ta olmaydi — shunda `0` (va O-02 xavfini bilib qo‘yasiz) |
| `TRUSTED_PROXY_HOPS` | `1` | `CLIENT_IP_HEADER=cf-connecting-ip` bilan birga; joylagandan keyin «Sizning IP»ni tekshiring (2-bo‘lim) |

## 2. Birinchi ishga tushgandan keyin
- [ ] `https://<manzil>/api/health` → `"ok"` va `"storage": "supabase"`.
- [ ] Admin bilan kiring → **Sozlamalar → Tizim va xavfsizlik**: hamma qator yashil yoki sababi tushunarli.
- [ ] Demo hisoblar (`@saranjom.uz`) **Foydalanuvchilar** sahifasida ko‘rinmasligi kerak: ular alohida demo bazada. Kirish oynasida demo tablari chiqishini va `admin@saranjom.uz` bilan kirganda faqat demo ma’lumot ko‘rinishini tekshiring.
- [ ] **Sozlamalar → Tizim**: «Proksi ortidagi IP» qatorida «Sizning IP» sizning haqiqiy IP’ingiz bo‘lsin (Cloudflare yoki Render serveri emas). Boshqa bo‘lsa `CLIENT_IP_HEADER` / `TRUSTED_PROXY_HOPS` ni to‘g‘rilang, aks holda hamma foydalanuvchi bitta IP bo‘lib ko‘rinib, kirish chegarasi hammani birdan bloklaydi.
- [ ] **Test xat yuborish** tugmasi (Tizim sahifasida) — o‘z emailingizga xat kelishi kerak.
- [ ] **Zaxirani hozir saqlash** tugmasi — Supabase’da `db/app.db` yangilanishi kerak.
- [ ] Render qayta ishga tushganda (Manual Deploy → Restart) ma’lumotlar qolishini tekshiring.

## 3. Sayt mazmuni (Sozlamalar)
- [ ] **Umumiy / Aloqa:** sayt nomi, shior (3 til), telefon, email, Instagram, manzil, ish vaqti; **texnik ishlar rejimi** (Umumiy’da) — yoqilsa yangi buyurtma berib bo‘lmaydi.
- [ ] **Buyurtma qoidalari:** bekor qilish soatlari va foizi, minimal summa, faol buyurtmalar limiti.
- [ ] **Komissiya:** foiz (jonli misol ko‘rsatiladi). **Mavjud buyurtmalar o‘z komissiyasini saqlaydi** — o‘zgarish faqat yangilariga ta’sir qiladi.
- [ ] **Kontent:** “Shartlar” va “Maxfiylik” matnlari — bu **yuridik matn**: shablon matnni yuristga ko‘rsatib, o‘zingiznikiga almashtiring. Ilova ichidagi standart matn faqat namuna.
- [ ] **Katalog:** xizmatlar, hududlar, qo‘shimchalar narxlari.
- [ ] **Shartnomalar:** kompaniya nomi, STIR, manzil, direktor, hisob raqami; matnlarni yuristga ko‘rsating. “Qabul qilmagan tozalovchi ish ololmasin”ni yoqish — sizning qaroringiz (yoqilsa, avval tozalovchilarni ogohlantiring).
- [ ] **Xarita:** OpenStreetMap fonini yoqiq qoldirish yoki o‘chirish (ochiq server og‘ir tijoriy yuklamaga mo‘ljallanmagan); joylashuvni kuzatish kerakmi.

## 4. Brauzer va qurilmalar (men tekshira olmaganlar)
- [ ] Haqiqiy telefonlarda (iPhone Safari, Android Chrome): ilovani o‘rnatish (`/app` sahifasi yo‘riqnomasi), pastki menyu, bo‘limlar oynasi, klaviatura ochilganda forma.
- [ ] Firefox va Safari’da bosh sahifa, kirish, buyurtma.
- [ ] **Joylashuv** haqiqiy telefonda (HTTPS): ruxsat so‘rovi, mijoz xaritasida harakat, “To‘xtatish”, ekran o‘chganda xulqi.
- [ ] **Passkey:** haqiqiy Face ID / barmoq izi / Windows Hello bilan qo‘shish va kirish (HTTPS’da). Virtual autentifikator bilan sinalgan, haqiqiy qurilmada — yo‘q.
- [ ] Ekran o‘quvchi (NVDA / VoiceOver) bilan asosiy yo‘l.

## 5. Xavfsizlik
- [ ] `docs/SECURITY_AUDIT.md` “Ochiq” jadvali: O-02, O-03, O-05, O-06, O-11 — qaror qabul qiling.
- [ ] `backend/scripts/gmail_relay.gs` dagi `TOKEN` — Render’dagi `EMAIL_RELAY_TOKEN` bilan bir xil va repodagi namunaviy matn emas.
- [ ] Repoda `.env`, kalit, parol yo‘qligini tekshiring (`.gitignore` himoya qiladi).

## 6. Yuklama va cheklovlar (bilib qo‘ying)
- SQLite bitta server uchun; Render free xizmati 15 daqiqa harakatsizlikdan keyin uxlaydi (birinchi so‘rov ~30 soniya).
- Yuklama sinovi o‘tkazilmagan.
- Surat/hujjat yuklash soatiga 30 ta (har foydalanuvchiga), xotirada hisoblanadi — server qayta ishga tushsa nollanadi.
- Push-bildirishnoma, Google/SMS orqali kirish, onlayn karta to‘lovi — **yo‘q** (`docs/KNOWN_ISSUES.md`).
- “Ilova” — o‘rnatiladigan veb-ilova (PWA); Google Play / App Store’da yuklab olinadigan APK/IPA emas.

## 7. `TRUSTED_PROXY_HOPS` ni jonli tekshirish (O-01 qoldig‘i)
Kod tomoni tuzatilgan va testlangan: server `X-Forwarded-For` ga **ishonmaydi**, faqat `TRUSTED_PROXY_HOPS=N` bo‘lsa sarlavhaning **o‘ngdan N-yozuvini** oladi. `render.yaml`dagi `1` — taxmin (Render haqiqiy IP’ni oxiriga qo‘shadi deb). Tekshirish:
1. Joylangandan keyin admin sifatida kirib, bir necha marta noto‘g‘ri parol bilan o‘z **test** akkauntingizda kirishga urinib ko‘ring (IP hisoblagich ishlashi uchun).
2. Brauzer DevTools yoki `curl` bilan `X-Forwarded-For: 1.2.3.4` sarlavhasini o‘zingiz qo‘shib so‘rov yuboring. Agar har safar boshqa qiymat yozsangiz IP chegarasi aylanib o‘tilsa — `TRUSTED_PROXY_HOPS` **kam** yoki **ko‘p** qo‘yilgan.
3. Belgi: hamma foydalanuvchi bir IP bo‘lib ko‘rinsa (tez-tez “juda ko‘p urinish” chiqsa) — qiymat **kam** (xavfsiz, lekin qattiq); sarlavha soxtalashtirilsa chegara aylansa — **ko‘p**.
Sozlamalar → Tizim va xavfsizlik sahifasida joriy qiymat ko‘rinadi.

## 8. Qaytarish rejasi
Render → Deploys → oldingi deploy → Rollback. Baza uchun: 0-banddagi zaxira. Yangi ustunlar eski kodni buzmaydi (faqat qo‘shilgan).

## Hozirgi sinov natijasi (2026-12-20, lokal)
`pytest`: **304 o‘tdi** (~3 daqiqa) · Brauzer (2026-12-24, qum maydoni serverida): demo-login 17/17 (qum maydoni va lokal demo rejimida ham), tracking 15/15, sidebar 42/42, settings 35/35, drawers 28/28, palette 11/11, wizard 10/10, pwa 9/9, dashboards 38/38, applicant 16/16, progress 20/20; passkey 13/13 va auth 40/40 (`localhost`dagi dev serverda) · Maket (`layout-audit.js`, 360 va 1280 px, uz va ru, hamma rol): 268 ko‘rinish, 0 topilma; sakkiz kenglikli to‘liq matritsa bu safar qayta yurgizilmadi · Tezlik: `docs/PERFORMANCE.md`. Tafsilot: `docs/QA_FINAL_REPORT.md`.
