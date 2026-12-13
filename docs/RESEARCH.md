# Tadqiqot va texnik qarorlar

Sana: 2026-yil 13-dekabr. Manbalar veb-qidiruv orqali ko‘rib chiqildi. **Rasmiy** belgisi xizmatning o‘z
hujjati degani; qolganlari ikkilamchi manba — ular ba’zan bir-biriga zid, shuning uchun hisob ochishda
tarif sahifasidan qayta tekshiring.

## 1. O‘xshash xizmatlardan olingan g‘oyalar

Urban Company, Taskrabbit, Thumbtack, Handy tahlillari ikkilamchi manbalar
([Sharetribe: Urban Company](https://www.sharetribe.com/create/how-to-build-website-like-urbancompany/),
[Sharetribe: Handy](https://www.sharetribe.com/create/how-to-build-website-like-handy/),
[YourStory](https://yourstory.com/2026/02/urban-company-built-trust-indias-home-services-market)) orqali o‘rganildi.

| G‘oya | SARANJOM’da |
|---|---|
| Narx buyurtmadan oldin aniq ko‘rinadi | Ro‘yxatdan o‘tmasdan ishlaydigan kalkulyator; server narxni qayta hisoblaydi |
| Ishonch: tekshirilgan ijrochi | Tozalovchi arizasi admin tasdig‘idan o‘tadi |
| Natijaning isboti | “Oldin” va “keyin” rasmlari majburiy |
| Kam qadamli buyurtma | 3 qadam; kiritilganlar ro‘yxatdan o‘tishda saqlanadi |

Brend, matn, dizayn va kod — o‘ziniki; hech bir xizmatdan nusxa olinmagan.

## 2. Hosting

| Variant | Xulosa | Sabab |
|---|---|---|
| **Render** (tanlandi) | Static Site + Free Web Service | Karta shart emas, GitHub’dan avtomatik deploy. API 15 daqiqada uxlaydi, oyiga 750 soat ([rasmiy](https://render.com/docs/free)) |
| Vercel Hobby | Rad etildi | Faqat notijoriy foydalanish ([rasmiy](https://vercel.com/docs/plans/hobby)); buyurtma platformasi tijoriy |
| Cloudflare Workers Free | Rad etildi | Next.js SSR uchun CPU limiti juda kichik ([OpenNext](https://opennext.js.org/cloudflare)) |
| Koyeb | Rad etildi | Mistral sotib olgach yangi foydalanuvchilar uchun bepul tarif yo‘q ([ikkilamchi](https://snapdeploy.dev/blog/koyeb-vs-free-container-tier)) |
| Railway | Rad etildi | Sinov krediti, keyin oyiga kichik kredit ([ikkilamchi](https://costbench.com/software/developer-tools/railway/free-plan/)) |
| Replit | Chuqur o‘rganilmadi | Ustuvor variantlar yetarli bo‘ldi |
| Oracle Always Free VPS | Zaxira variant | Karta talab qiladi, bo‘sh turgan server qaytarib olinishi mumkin, limit 2026’da kamaygani haqida xabar bor ([InfoQ](https://www.infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)) |

**Qaror:** sayt statik fayllar sifatida chiqariladi (Next.js `output: export`), shuning uchun u hech qachon
uxlamaydi. Faqat API uxlaydi. Ommaviy katalog to‘g‘ridan-to‘g‘ri Supabase’dan o‘qiladi, ya’ni narxlarni
ko‘rish API uyg‘onishini kutmaydi.

## 3. Ma’lumotlar bazasi, login, fayllar: Supabase

- Free: 500 MB baza, 1 GB fayl, 1 hafta faoliyatsizlikda to‘xtaydi, avtomatik zaxira yo‘q
  ([rasmiy narxlar](https://supabase.com/pricing)). Zaxira uchun o‘z skriptimiz va tiklash testi yozildi.
- Yangi kalit turlari `sb_publishable_` / `sb_secret_`
  ([rasmiy](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys)).
- Yangi jadvallar Data API’ga avtomatik ochilmaydi
  ([rasmiy changelog](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically));
  migratsiyada kerakli `GRANT` lar aniq yozilgan.
- Render IPv6’ga chiqa olmaydi, bepul Supabase’ning to‘g‘ridan-to‘g‘ri manzili faqat IPv6 — **Session pooler**
  ishlatiladi ([rasmiy](https://supabase.com/docs/guides/database/connecting-to-postgres),
  [Render](https://render.com/articles/how-to-connect-a-render-service-to-supabase-postgres)).

## 4. Email kodi

- Supabase’ning o‘z pochtasi faqat jamoa a’zolariga, soatiga 2 ta xat; o‘z SMTP ulansa sukut bo‘yicha 30/soat
  ([rasmiy](https://supabase.com/docs/guides/auth/auth-smtp)).
- Render Free chiquvchi SMTP portlarini yopgan
  ([Render](https://render.com/articles/can-i-send-email-over-smtp-from-render)). Bizga ta’sir qilmaydi:
  xatni API emas, Supabase yuboradi.
- Resend begona manzilga yuborish uchun tasdiqlangan domen talab qiladi
  ([rasmiy](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)).
- **Tavsiya:** domen yo‘q bo‘lsa Gmail ilova paroli; domen bo‘lsa Brevo yoki Resend.

## 5. Kod texnologiyalari

| Qaror | Sabab |
|---|---|
| npm workspaces monorepo (`shared`, `api`, `web`) | Narx va holat qoidalari bitta joyda, sayt va server bir xil hisoblaydi |
| Next.js 16.5 (static export) + React 19.3 | 2026-yil oktyabridagi RSC zaifliklari tuzatilgan versiyalar ([xabar](https://thehackernews.com/2026/10/nextjs-ships-out-of-band-patch-for-two.html)) |
| NestJS 12 | Modulli tuzilma, guard va validatsiya |
| TypeScript 6.0 (7 emas) | typescript-eslint va Nest CLI hali 7 ni qo‘llamaydi |
| ORM emas, `pg` + SQL migratsiyalar | Poyga holatlari shartli `UPDATE`, `EXCLUDE` cheklovi va lock bilan hal qilinadi |
| O‘z UI komponentlari, qo‘lda yozilgan service worker | Kam bog‘liqlik; shaxsiy ma’lumot keshlanmasligini to‘liq nazorat qilish |
| Vitest, Playwright, lokal Supabase | Haqiqiy baza, haqiqiy auth va email kodi bilan test |

## 6. Ataylab qilinmaganlar

- **Haqiqiy onlayn to‘lov** (Payme/Click): tadbirkor hisobi va shartnoma kerak. Hozir naqd va aniq
  belgilangan **sinov** to‘lovi; provayder qo‘shish uchun imzolangan webhook qismi tayyor.
- **SMS**: pullik.
- **Real vaqtli ulanish** (websocket): chat 5 soniyada bir yangilanadi; bepul tarifda soddaroq va ishonchliroq.
