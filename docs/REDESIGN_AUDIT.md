# Redesign auditi (SARANJOM 1.0 holati)

Sana: 2026-12-13 · Commit: `50ffd1d` · Usul: `scripts/ui-audit.mjs` — 35 sahifa × 390/768/1440 px = 105 surat,
demo ma’lumot bilan (`scripts/seed-demo.mjs`), mehmon, mijoz, tozalovchi va admin nomidan. Kod o‘qib chiqildi.

## O‘lchangan

| Tekshiruv | Natija |
|---|---|
| Gorizontal skroll | 0 |
| Yorliqsiz maydon, nomsiz tugma, alt’siz rasm | 0 |
| Konsol/tarmoq xatosi | 0 (bitta 404 audit ro‘yxatidagi noto‘g‘ri manzil edi) |
| Mobil’da 40 px dan kichik bosish nishoni | 237 ta (asosan footer havolalari 32 px, logotip 21 px) |

## Vizual kamchiliklar (Kuzatilgan)

| ID | Daraja | Muammo | Qayerda |
|---|---|---|---|
| V1 | High | Birorta ham fotosurat yo‘q; sahifa oq kartochkalar ketma-ketligi | barcha ommaviy sahifalar |
| V2 | High | Hero — bir xil yashil blok, mahsulot yoki natija ko‘rinmaydi, ishonch belgisi yo‘q | bosh sahifa |
| V3 | High | Hamma sahifa bir xil kompozitsiya: sarlavha + kartochkalar | about, how, faq, contact, pricing |
| V4 | Medium | Xizmat kartochkalari faqat kichik ikonka bilan, davomiylik ko‘rsatilmaydi | services, home |
| V5 | Medium | Logotip — oddiy uy ikonkasi; brend sifatida tanilmaydi | header, ikonlar |
| V6 | Medium | Narxlar sahifasida hududlar uzun bitta ustun | pricing |
| V7 | Medium | Auth sahifalari bo‘sh maydonda bitta kartochka | login, register |

## UX kamchiliklari

| ID | Daraja | Muammo |
|---|---|---|
| U1 | High | Mijoz va tozalovchida dashboard yo‘q: birinchi ekran — xom ro‘yxat |
| U2 | High | Mobil’da pastki navigatsiya yo‘q; kabinet menyusi gorizontal skrollda yashirinadi |
| U3 | Medium | Kabinetlarda ommaviy footer chiqadi va joy egallaydi |
| U4 | Medium | Admin ro‘yxatlarida jadval, saralash va sahifalash deyarli yo‘q |
| U5 | Medium | Audit jurnali xom JSON ko‘rsatadi |
| U6 | Medium | Toast va breadcrumb yo‘q; amal natijasi ko‘pincha sezilmaydi |
| U7 | Low | Buyurtma 3 qadamda zich; izoh, to‘lov, manzil bir ekranda aralash |

## Ishonch va ma’lumot

- **F1 (Medium, Kuzatilgan):** integratsiya testlari yaratgan `t-…` hududlari bazada faol qoladi va ommaviy
  narxlar sahifasida hamda tozalovchi formalarida chiqadi (lokal bazada). Testlar o‘zidan keyin tozalashi kerak.
- **F2 (Medium, Kodda):** `apps/api/.../admin.controller.ts` — bloklangan tozalovchining `in_progress` ishi
  qaytarilmaydi; tozalovchi API’ga kira olmagani uchun ish osilib qoladi (faqat admin bekor qila oladi).
- **F3 (Low, Kodda):** aloqa murojaatini “ko‘rildi” qilish audit jurnaliga yozilmaydi.

## Saqlab qolinadigan kuchli tomonlar

Backend’dagi rol/egalik tekshiruvi, shartli `UPDATE` + advisory lock, idempotency kalitlari, narxni serverda
hisoblash, RLS, private bucket, 62 integratsiya testi. **Bu qism qayta yozilmaydi.**
