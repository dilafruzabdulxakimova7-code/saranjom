# Amalga oshirish rejasi — SARANJOM 2.0

Shox: `feature/saranjom-2`. Foydalanuvchi ruxsat kutmaslikni aytgan (brainstorming tasdiq bosqichi shu sabab
o‘tkazib yuborilgan). GitHub’ga push va deploy — faqat ruxsat bilan.

## Demo muhit (lokal)

`npm run db:start` → `npm run env:local` → API (`NODE_ENV=test`) → `node scripts/seed-demo.mjs`.
Hisoblar `demo.*@saranjom.test`, parol `Demo-pass-123`. Audit: `node scripts/ui-audit.mjs <papka>`.

## Ma’lumotlar bazasi qo‘shimchalari (yangi migratsiya, eski ma’lumot saqlanadi)

`bookings.confirmed_at, completion_report, checklist` · `services.image_key, checklist` ·
`favorite_services` · `cleaner_services` (bo‘sh = hammasi) · `cleaner_profiles.show_publicly` ·
`reviews.publish_consent, is_featured` · `cleaner_documents` + private bucket · `message_reads` ·
`notifications` realtime publication.

## Vazifalar

- [x] F1 Audit: suratlar, o‘lchov, 5 hujjat
- [x] F2a Fotosuratlar quvuri (`scripts/make-images.mjs`)
- [x] F2b Logotip tizimi (`scripts/make-logo.mjs`)
- [x] F2c Token’lar, asosiy komponentlar, header/footer
- [x] F3 Ommaviy sayt (bosh sahifa 12 bo‘lim, xizmatlar, narxlar, qolganlari, auth)
- [x] F4a Migratsiya + API: dashboard, favorites, confirm, reviews, payments, conversations + testlar
- [x] F4b Mijoz kabineti (12 sahifa)
- [x] F5 Tozalovchi kabineti (checklist, hisobot, xizmat turlari, hujjatlar)
- [x] F6 Admin kabineti (grafiklar, to‘lov, sharh, chat, hujjat)
- [x] F7 Buyurtma oqimi 8 bosqich
- [x] F8 Realtime bildirishnomalar (e2e/realtime: darhol yangilanish va faqat o‘z qatorlari)
- [ ] F9 Mobil (320–1920), F10 accessibility va performance
- [x] F11 Xavfsizlik qayta tekshiruvi (`security-auditor`) — S8–S10 tuzatildi va testlandi; S12, S13 ochiq
- [ ] F12 To‘liq regressiya, tugma tekshiruvi, yakuniy suratlar, hujjatlar
- [ ] F13 Demo deploy — **foydalanuvchi hisoblari kerak** (docs/DEPLOYMENT.md)

## Qo‘llangan skill’lar

| Skill | Nimaga |
|---|---|
| deep-code-audit | audit usuli va topilma darajalari |
| visual-hierarchy, design-systems, interaction-design, mobile-native, emil-design-eng | dizayn tizimi va mobil |
| engineering-workflow, superpowers (brainstorming, systematic-debugging) | bosqichlar, tizimli debugging |
| database-architect | yangi jadvallar va migratsiya |
| dataviz | admin grafiklari |
| security-auditor | kabinetlardan keyingi xavfsizlik tekshiruvi |

Keyingi bosqichlarda o‘qiladigan: playwright, performance, api-security, break-ui.
“frontend design” va “accessibility” nomli skill o‘rnatilmagan.
