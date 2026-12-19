# O‘lchamlar bo‘yicha sinov hisoboti

Skript: `e2e/responsive-audit.js` (Chromium, telefon emulyatsiyasi). Har bir sahifa har bir kenglikda ochilib, DOM o‘lchanadi (gorizontal skroll, o‘ng chetdan chiqqan element, kesilgan matn, kichik tugma, 16 px dan kichik maydon, nomsiz tugma, h1, kontrast, konsol xatosi).

## Qamrov
| O‘lcham | 320 · 360 · 390 · 430 · 768 · 1024 · 1280 · 1440 · 1920 |
|---|---|
| Til / mavzu | O‘zbekcha light (to‘liq, 405 sahifa-tekshiruv); inglizcha light (320, 390, 768, 1440 — 180); ruscha dark (320, 390, 768, 1440 — 180); o‘zbekcha dark (360, 1280 — 90) |
| Sahifalar | Anonim: bosh sahifa, xizmatlar, kirish, ro‘yxat (mijoz va tozalovchi), parolni tiklash, shartlar, buyurtma ustasi · Mijoz: panel, ustaning qadamlari, buyurtmalar va tafsilot, manzillar, chat, xabarlar, profil · Tozalovchi: panel, takliflar, ishlar, ish sahifasi, **jadval**, **daromad**, profil, sharhlar · Arizachi · Admin: panel, **tahlil**, buyurtmalar, tozalovchilar, foydalanuvchilar, katalog, sozlamalar, shikoyatlar, sharhlar, to‘lovlar, xabarlar, jurnal, chat |

## Natija (tuzatishlardan keyingi yakuniy yurgizish)
| Tekshiruv | Natija |
|---|---|
| Gorizontal skroll | **0** (barcha til, mavzu va kenglikda) |
| O‘ng chetdan chiqqan element | **0** |
| Nomsiz tugma/maydon (360 px) | **0** |
| h1 yo‘q sahifa | **0** (har sahifada bitta h1) |
| Kutilmagan yo‘naltirish | **0** |
| Konsol xatosi | faqat kutilgani: ariza hali tasdiqlanmagan tozalovchi `/api/cleaner/offers` ga 403 oladi va ekranda tushuntirish ko‘rsatiladi |

## Audit topgan va tuzatilgan muammolar
1. **1024 px:** bosh sahifadagi reyting kartasi hero bloki chegarasidan 16 px chiqib, sahifada 2 px gorizontal skroll hosil qilardi → 900–1199 px da ichkariga surildi.
2. **320 px:** ro‘yxatdan o‘tishdagi ikkinchi rol kartasi 4 px chiqib, qirqilardi → ustunlar `minmax(0, 1fr)`, matn o‘raladi, 360 px dan tor ekranda bitta ustun.
3. **Bosish maydoni:** “Hammasi →”, “Batafsil →”, “Parolni unutdingizmi?” va kirish sahifasi logotipi 25–32 px balandlikda edi → kamida 44 px.
4. Avvalgi bosqichlardan: admin sanalar maydoni 360 da 13 px chiqishi, “960 ming” yozuvining o‘ralishi (tuzatilgan).

## Glass dizayn bosqichida (2026-12-19) topilgan va tuzatilgan
1. **Parol maydoni 14.7 px** (yorliq shriftini meros olardi) → iOS’da fokusda sahifa yaqinlashardi. Hamma `input/select/textarea` endi 16 px (`1rem`).
2. **320 px, ruscha admin paneli:** kartalar 311 px (5 px gorizontal chiqish) → grid bolalariga `min-width: 0`, diagramma `max-width: 100%`.
3. **320–360 px pastki menyu:** ruscha/o‘zbekcha yozuvlar qirqilardi → ≤ 360 px da faqat faol bo‘lim yozuvi (to‘liq), qolganlari ikonka (ekran o‘quvchi uchun matn bor); 361–430 px da yozuv `0.6rem`.
4. Sensorli qurilmada (`pointer: coarse`) zich ro‘yxat qatorlari, matnli tugmalar va logotip kamida 44 px.

## Qolgan, hal qilinmagan kuzatuvlar (halol)
- “16 px dan kichik maydon”: belgilash katakchalari (checkbox/radio) — brauzerning standart o‘lchami; matn kiritiladigan maydonlar 16 px (iOS’da yaqinlashtirish yo‘q).
- Admin ro‘yxatlaridagi ism / `№` havolalari (batafsil panelni ochadi) sensorli qurilmada 36 px balandlikda — WCAG 2.2 minimumi (24 px) dan katta, lekin 44 px emas (matn ichida joylashgani uchun).
- “40 px dan kichik tugma”: ekran o‘quvchiga mo‘ljallangan yashirin `input.sr-only` lar (ko‘rinadigan belgi 26 px, WCAG 2.2 minimumi 24 px) va telefonda bir nechta ixcham ikkilamchi havolalar.
- “Kesilgan matn” ro‘yxatidagi bannerlar va `sr-only` elementlar — bezak doirasi/ko‘rinmas matn tufayli o‘lchov signali; ko‘z bilan tekshirilganda matn kesilmagan.
- Kontrast: baho yulduzlari 3.19:1 (matn emas, grafik belgi — me’yor 3:1; yonida raqam ham yoziladi); qadam raqamlari soyasi (`aria-hidden` bezak).
- Haqiqiy qurilma (iPhone, Android), Safari va Firefox — **sinalmagan**; faqat Chromium emulyatsiyasi. Skrinshotlar tekshirilganda telefon ko‘rinishi to‘g‘ri chiqdi.

Qo‘lda ko‘rib chiqilgan skrinshotlar: bosh sahifa (1280 light, 390 dark), kirish va ro‘yxat (1280, 390), mijoz paneli (1280, 390), buyurtma ustasi (1280, 390), tozalovchi ish sahifasi (1280, 360), admin paneli va tahlil (1280, 390), tozalovchi paneli/jadvali/daromadi (1280).
