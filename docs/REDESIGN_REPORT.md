# Redizayn hisoboti

Branch: `redesign/saranjom-2-ui`. O‘zgarishlar commit qilinmagan. Hujjatlar: `UI_UX_AUDIT.md` (boshlang‘ich audit), bu fayl, `SECURITY_AUDIT.md`, `I18N_REPORT.md`, `RESPONSIVE_TEST_REPORT.md`, `PWA_REPORT.md`, `QA_FINAL_REPORT.md`, `KNOWN_ISSUES.md`, `IMAGE_CREDITS.md`.

## 1-bosqich — audit
`UI_UX_AUDIT.md` va `SECURITY_AUDIT.md`. Kritik xavfsizlik xatolari shu bosqichda tuzatildi.

## 2-bosqich — dizayn tizimi
- `frontend/css/styles.css` qayta yozildi: rang tokenlari (zumrad yashil, oq, yumshoq kulrang, navy), Light va Dark.
- `frontend/js/theme.js` (yangi): Tizim / Yorug‘ / Qorong‘i, tanlov saqlanadi, sahifa chizilishidan oldin ishlaydi.
- Sarlavhada almashtirish tugmasi, profilda “Ko‘rinish” bo‘limi.
- Harakat: sahifa ochilishi, modal, toast, grafik; `prefers-reduced-motion` da o‘chadi.

## 3-bosqich — joylashuv va navigatsiya
Tuzatilgan xatolar (hammasi oldingi versiyada ham bor edi):

| Xato | Tuzatish |
|---|---|
| “Ro'yxatdan o'tish” tugmasi 320–360px da qirqilardi | yashirish qoidasi tuzatildi |
| Mijozning “Manzillar” sahifasiga hech qayerdan o‘tib bo‘lmasdi | menyuga qo‘shildi |
| Adminning “Komissiya va qoidalar” sahifasi menyuda yo‘q edi | menyuga qo‘shildi |
| Telefonda admin sahifalarining yarmiga yo‘l yo‘q edi | pastki menyuda “Yana” varag‘i |
| Mehmon uchun telefonda menyu yo‘q edi | menyu tugmasi |
| Buyurtma ro‘yxati 320–360px da ekrandan kengayardi | holat belgisi qatorga bo‘linadi |
| Keng ekranda ikki ustunli joylashuv ishlamasdi | CSS tartibi tuzatildi |
| Menyu yozuvlari kesilardi | qisqa nomlar |

## 4-bosqich — rol kabinetlari va arizachi
| Rol | Qo‘shildi |
|---|---|
| Arizachi | 4 qadamli ariza holati; hujjat yuklash/almashtirish/o‘chirish (katta rasm brauzerda kichraytiriladi); rad etilgach sabab va qayta topshirish |
| Mijoz | o‘z rangidagi salomlashuv bloki; “Tez buyurtma” xizmatlari; sevimlilar (panel va Xizmatlar sahifasida) |
| Tozalovchi | o‘z rangidagi ish paneli; ish qabul qilish kaliti; 6 oylik daromad grafigi (ekran o‘quvchi uchun jadval bilan) |
| Admin | o‘z rangidagi panel; arizada hujjatlarni ko‘rish; buyurtmalar hisoboti (CSV, sana bo‘yicha) |

Yo‘lda tuzatilganlar: bekor bo‘lgan buyurtmada shaxsiy ma’lumot ko‘rinishi, takroriy “Tasdiqlash”, qayta ariza yo‘qligi, karta tepasidagi bo‘sh joy, 360px da sana maydonlari ekrandan chiqishi.

Tekshiruv: `pytest` 92 o‘tdi; Chromium'da arizachi oqimi 16/16, panellar 38/38 (320, 360, 1280; light va dark; konsol xatosiz).

Cheklov: hujjat yuklash jonli Supabase bilan va haqiqiy telefon kamerasi bilan sinalmagan.

## 5-bosqich — kirish va ro‘yxatdan o‘tish
- Yangi ko‘rinish: telefonda bitta ustun, keng ekranda yonida SARANJOM paneli.
- Parolni ko‘rsatish/yashirish, takrorlash, jonli parol talablari, “Meni eslab qol”.
- Email kodi: email yuborish sozlangan bo‘lsa ro‘yxatdan o‘tishda so‘raladi (`REQUIRE_EMAIL_CODE`).
- Faol qurilmalar ro‘yxati brauzer va tizim nomi bilan.

**Muhim o‘zgarish:** jonli saytda email relay sozlangan bo‘lsa, ro‘yxatdan o‘tish endi kod talab qiladi. Xat yetib bormasa hech kim ro‘yxatdan o‘ta olmaydi — unda Render'da `REQUIRE_EMAIL_CODE=0`.

Qilinmadi: Google orqali kirish (egasi Google OAuth client ID ochishi kerak), SMS kod (pullik provayder), faqat telefon bilan ro‘yxatdan o‘tish (SMS'siz tasdiqlab bo‘lmaydi). Bu tugmalar saytda ko‘rsatilmaydi.

Tekshiruv: `pytest` 109 o‘tdi; Chromium'da 40/40 (320, 360, 1280; light va dark). Haqiqiy email yuborish sinalmagan (sinov rejimida kod ekranda ko‘rsatiladi).

## 6-bosqich — passkey / biometriya
- Kirish sahifasida “Passkey bilan kirish” (brauzer qo‘llasa), email yozmasdan.
- Profilda qurilma qo‘shish (joriy parol bilan), ro‘yxat, o‘chirish.
- Server: `app/routes/passkeys.py`; yangi bog‘liqlik `webauthn==3.0.1`; `PUBLIC_URL` bo‘lmasa Render'ning `RENDER_EXTERNAL_URL` olinadi.

Tekshiruv: `pytest` 126 o‘tdi (testda haqiqiy kalit bilan imzolaydigan dasturiy qurilma); Chromium virtual autentifikatori bilan 13/13. Haqiqiy telefon va Windows Hello **sinalmagan**.

## 7-bosqich — uch til
Inglizcha qo‘shildi (`i18n-en.js`, `messages_en.py`, katalog `name_en`, email matnlari, `/en/...` manzillari, `<select>` bilan til tanlash). Eski baza `users.lang` cheklovini **ma’lumotga tegmasdan** yangilaydi (sxema matni almashtiriladi; `main` kodi yaratgan haqiqiy bazada 103 qator, butunlik “ok”, tashqi kalit xatosi 0). Batafsil: `docs/I18N_REPORT.md`.

## 8-bosqich — o‘lchamlar
9 kenglik (320…1920) × uch til × light/dark: gorizontal skroll 0, kesilgan element 0 (avtomatik audit topgan 3 ta xato — hero kartasi 1024 da, rol kartalari 320 da, kichik havolalar — tuzatildi). Batafsil: `docs/RESPONSIVE_TEST_REPORT.md`.

## 9-bosqich — PWA
Manifest (maskable ikonka, shortcut, skrinshot), qobiqni oldindan keshlaydigan service worker (internetsiz ochiladi), “Internet yo‘q” ekrani, o‘rnatish tugmasi (Android/desktop + iOS yo‘riqnomasi), yangilanish xabari; shaxsiy ma’lumot keshlanmaydi. Push **yo‘q**. Batafsil: `docs/PWA_REPORT.md`.

## 10-bosqich — rasm, harakat va yangi imkoniyatlar
Ko‘rinish: haqiqiy (litsenziyali) fotosuratlar `<picture>` (AVIF/WebP) bilan, animatsiyali sonlar, ko‘rinishga kirganda paydo bo‘lish, silliq o‘tishlar (`prefers-reduced-motion` hurmat qilinadi), qayta qurilgan bosh sahifa, kirish/ro‘yxatdan o‘tish va buyurtma ustasi. Rasmlar: `docs/IMAGE_CREDITS.md`.

**Yangi, haqiqiy backend bilan ishlaydigan imkoniyatlar** (qo‘shimcha jadvallar, API va testlar bilan):
| Imkoniyat | Kim uchun | Nima |
|---|---|---|
| **Jonli narx kalkulyatori** | Hamma | Bosh sahifada xizmat, xona, hammom, tuman — narx serverning haqiqiy hisobidan darhol; “Buyurtma berish” tanlovni ustaga uzatadi |
| **Jonli tozalash ro‘yxati** | Mijoz, tozalovchi, admin | Har buyurtmada xizmat va qo‘shimcha xizmatlarga mos bandlar; tozalovchi ish davomida belgilaydi, mijoz sahifasi o‘zi yangilanadi (progress halqasi, holat chizig‘i, qolgan vaqt) |
| **Oldin/keyin foto-hisobot** | Mijoz, tozalovchi, admin | Tozalovchi telefondan surat yuklaydi (6 tagacha), mijoz haqiqiy suratlardan yasalgan solishtirish slayderini ko‘radi; suratlar faqat ishtirokchilarga, hisob o‘chirilsa suratlar ham o‘chadi |
| **Tozalovchi darajalari** | Tozalovchi, mijoz | Yangi → Bronza → Kumush → Oltin → Brilliant: bajarilgan ish va baholardan hisoblanadi (qo‘lda berilmaydi), keyingi darajagacha nima yetishmasligi ko‘rsatiladi |
| **Haftalik jadval va daromad tahlili** | Tozalovchi | Hafta ko‘rinishi, oylik daromad, xizmat bo‘yicha taqsimot, baholar taqsimoti |
| **Boshlash yo‘riqnomasi, oylik xarajat, qayta buyurtma, chek (chop etish)** | Mijoz | Manzil → buyurtma → sevimli → baho → passkey; bir bosishda oxirgi buyurtmani takrorlash |
| **Tahlil sahifasi** | Admin | Davr bo‘yicha ko‘rsatkichlar (oldingi davr bilan), kunlik/haftalik diagramma, **talab xaritasi** (hafta kuni × soat), buyurtma voronkasi, eng yaxshi tozalovchilar, qayta buyurtma ulushi |
| **Admin paneli** | Admin | Harakat talab qiladigan ishlar kartalari, animatsiyali ko‘rsatkichlar, so‘nggi voqealar lentasi |
| **Ctrl+K buyruqlar paneli** | Hamma (admin: odam qidirish) | Sahifa, amal, til, mavzu, buyurtma raqami bo‘yicha o‘tish |
| **Kuchaytirilgan buyurtma ustasi** | Mijoz | Rasmli xizmatlar, sana lentasi, vaqt tugmalari (kech vaqt yopiladi), narx xulosasi, “keyin nima bo‘ladi” |

## 11-bosqich — QA, xavfsizlik, tezlik
Batafsil: `docs/QA_FINAL_REPORT.md`, `docs/SECURITY_AUDIT.md`, `docs/KNOWN_ISSUES.md`. Statik fayllar uchun to‘g‘ri MIME va kesh sarlavhalari (test bilan), `modulepreload`, 16 ta rasm 480/960/1600 px da AVIF/WebP.

## 12-bosqich — shisha (glass) dizayn, batafsil panellar, sozlamalar, chiqarishga tayyorlash (2026-12-19)
Sabab: kabinetlar (admin, mijoz, tozalovchi) hali ham “sodda” ko‘rinardi; hisobotlar bosilmasdi; sozlamalar bitta formada edi; telefonda menyu oddiy edi.

| Yo‘nalish | Nima qilindi |
|---|---|
| **Rasmli logotip** | Matn emas, belgi: gradiyentli yumaloq kvadrat ichida uy, uchqunlar va “S” egri chizig‘i (`icons/logo.svg`, `js/logo.js`). Ilova ikonkalari (180/192/512/maskable) va sharing rasmi (`img/og.jpg`, 1200×630) shundan chiqarilgan. Sarlavhada ustiga kelganda uchqunlar harakatlanadi. |
| **Shisha dizayn** (`css/glass.css`) | Aurora fon, shaffof “shisha” kartalar (`backdrop-filter`), har rolga o‘z rangi (admin — indigo, mijoz — yashil, tozalovchi — moviy), suzuvchi yon panel, bosilgan bo‘lim uchun silliq “tabletka”, kartalarda sichqoncha ustiga kelganda yengil og‘ish va yorug‘lik (faqat `hover: hover` qurilmalarda; “harakatni kamaytirish” hurmat qilinadi). Ranglar faqat `styles.css` tokenlarida — `test_design.py` kontrast va token qoidasini tekshiradi. |
| **Bo‘limlar orasida o‘tish** | View Transitions: sahifa almashganda yengil siljish/xira; qo‘llab-quvvatlamasa yoki tezlik pastligida oddiy almashadi. Ctrl+K paneli, buyurtma ustasi va barcha testlar bilan tekshirilgan. |
| **Batafsil panellar** | `js/drawer.js` + `views-drawers.js`: har ko‘rsatkich (KPI), diagramma ustuni, issiqlik xaritasi katagi, voronka bosqichi, reyting qatori, odam nomi, to‘lov/audit/ariza/shikoyat/sharh qatori bosilsa — yon panel (telefonda pastdan chiqadigan oyna). Ichida ro‘yxat → buyurtma → “Orqaga”; fokus panelga o‘tadi, orqa sahifa o‘chiriladi (`inert`), Esc yopadi, klaviatura (Enter/Space) ishlaydi. Tozalovchi o‘z ish kartasini oldindan ko‘ra oladi, lekin mijozning narxi/komissiyasi unga **ko‘rinmaydi** (test). |
| **Har bo‘limga xos imkoniyatlar** | Admin: tahlil (davr solishtirish, voronka, talab xaritasi, reyting jadvali), to‘lovlar jami + usul bo‘yicha va jadval qidiruvi, audit qidiruvi. Tozalovchi: daraja zinapoyasi, daromad tafsilot, reyting bo‘yicha sharhlar, jadvaldan oldindan ko‘rish. Mijoz: oylik xarajat ustunlari, bosilsa shu oy buyurtmalari. |
| **Sozlamalar** | Admin: 10 kategoriya (Umumiy, Aloqa, Buyurtma qoidalari, Komissiya, Tozalovchilar, Bildirishnomalar, Kontent, Katalog, Tizim va xavfsizlik, Jurnal) + qidiruv, saqlanmagan o‘zgarish ogohlantirishi, “Standartga qaytarish”. **Hammasi serverda majburlanadi** (UI yashirgani yetarli emas). Foydalanuvchi: Profil, Xavfsizlik, Qurilmalar, Bildirishnomalar, Ko‘rinish, Ilova, Maxfiylik (ma’lumotni yuklab olish), tozalovchiga — Ish sozlamalari. Tuzilma xizmat platformalarida odatiy bo‘lgan bo‘limlarga (profil, xavfsizlik, qurilmalar, bildirishnomalar, ko‘rinish, maxfiylik/ma’lumot eksporti; adminda — umumiy, buyurtma qoidalari, komissiya, kontent, tizim holati, jurnal) tayanadi; konkret saytlar bilan **sayt-sayt solishtirish hujjatlashtirilmagan**. Loyihada yo‘q narsalarga tegishli sozlamalar (pul yechish, promo-kod, push, ikki bosqichli SMS) **qo‘shilmadi** — ular ishlamaydigan o‘chirgich bo‘lib qolardi (`KNOWN_ISSUES.md`). |
| **Kirish sahifasi** | Demo tugmasi bosilsa email va parol **maydonlari to‘ldiriladi** (o‘zi kirmaydi), “Kirish” tugmasi e’tiborga olinadi. |
| **Ilova va qurilmalar** | `#/app` sahifasi (yuklab olish yo‘riqnomasi), telefonda suzuvchi pastki menyu + to‘liq ekranli bo‘limlar oynasi, planshetda ikonkali panel. `PWA_REPORT.md`. |
| **Chiqarishga tayyorlash** | Xavfsizlik: IP aniqlash (`TRUSTED_PROXY_HOPS`, `--no-proxy-headers`), muvaffaqiyatli kirish IP hisobini nollamaydi (O-07), eksportda komissiya sizishi yopildi (S-20), `robots.txt`/`sitemap.xml`/Open Graph. Toza virtual muhitda `pip install` + ishga tushish tekshirildi. Ro‘yxat: `RELEASE_CHECKLIST.md`. |

## Qaysi rol tayyor
| Rol | Holat |
|---|---|
| Mijoz | Tayyor: ro‘yxat/kirish (parol, passkey, email kodi), buyurtma, jonli kuzatuv, chat, baho, chek, manzillar, profil/xavfsizlik |
| Tozalovchi | Tayyor: ariza va hujjatlar, takliflar, ish sahifasi (ro‘yxat + suratlar), jadval, daromad, daraja, sharhlar |
| Arizachi | Tayyor: bosqichma-bosqich ariza, hujjat yuklash, holat, rad etilsa qayta topshirish |
| Admin | Tayyor: panel, tahlil, buyurtma/foydalanuvchi/ariza/katalog/shikoyat/sharh/to‘lov/jurnal, CSV hisobot, 10 kategoriyali sozlamalar |

Yakuniy raqamlar `docs/QA_FINAL_REPORT.md` da.
