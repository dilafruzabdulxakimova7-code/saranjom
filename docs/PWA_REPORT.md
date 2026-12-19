# PWA hisoboti

## Nima bor
| Narsa | Holat |
|---|---|
| Manifest (`frontend/manifest.webmanifest`) | `id`, `start_url`, `scope`, `display: standalone`, `theme_color` (= brend rangi, test tekshiradi), ikonkalar (192, 512, **maskable** 512, SVG), 3 ta **shortcut** (Yangi buyurtma, Buyurtmalarim, Kirish), skrinshotlar (keng va tor — o‘rnatish oynasi uchun). |
| Ikonkalar | **Yangi rasmli logotip** (`frontend/icons/logo.svg`: yashil gradiyentli yumaloq kvadrat ichida uy, tozalik uchqunlari va “S” egri chizig‘i; kichik o‘lchamda soddalashadi). PNG: 180, 192, 512 va maskable 512 — SVG’dan chiqarilgan. iOS uchun `icon-180.png`, `apple-mobile-web-app-*` meta teglar. Sarlavhada animatsiyali SVG logotip (`js/logo.js`, ustiga kelganda uchqunlar harakatlanadi). |
| Service worker (`frontend/sw.js`) | Dastur qobig‘i (36 fayl: barcha JS/CSS modullar, offlayn sahifa, ikonkalar) oldindan keshlanadi — **internetsiz ham ochiladi**. Kod: tarmoq-birinchi (4 soniya), yo‘q bo‘lsa kesh. Rasmlar: kesh-birinchi, 80 tagacha. Versiya o‘zgarganda eski keshlar o‘chadi. |
| Shaxsiy ma’lumot | `/api/*` so‘rovlari **hech qachon keshlanmaydi** (service worker ularga tegmaydi); `no-store` javoblar keshlanmaydi. Test: `tests/test_pwa.py` + brauzer tekshiruvi (kirgan foydalanuvchi sahifalarini ochgandan keyin keshda `/api/` yo‘q). |
| Offlayn xabar | Ilova internetsiz ochilsa foydalanuvchi “chiqib ketgan” ko‘rinmaydi: “Internet yo‘q” ekrani + yuqorida sariq chiziq; ulanish tiklansa o‘zi yangilanadi. Brauzer “online” desa-yu server javob bermasa ham chiziq chiqadi. `offline.html` (skriptsiz, uch tilda) — qobiq keshda bo‘lmagan holat uchun. |
| Yuklab olish sahifasi | `#/app` — qurilma maketlari (telefon/planshet/kompyuter), “O‘rnatish” tugmasi (brauzer ruxsat bersa), Android / iPhone / kompyuter uchun qadamma-qadam yo‘riqnoma, ilova nimalar beradi (offlayn qobiq, to‘liq ekran, bosh ekran belgisi). Brauzer tezkor o‘rnatishni bermasa, tugma o‘rniga yo‘riqnoma ko‘rsatiladi. |
| O‘rnatish | Chrome/Edge/Android: `beforeinstallprompt` ushlanadi → profilda karta, telefon menyusida va Ctrl+K panelida “Ilovani o‘rnatish”. iOS: Safari’da avtomatik taklif yo‘q, shuning uchun “Ulashish → Bosh ekranga” yo‘riqnomasi ko‘rsatiladi. O‘rnatilgan bo‘lsa karta shuni aytadi. |
| Yangilanish | Yangi service worker o‘rnatilsa: “Yangi versiya tayyor. Sahifani yangilang” xabari. |

## Tekshiruv natijasi (Chromium, localhost)
Brauzerda skript (9 tekshiruv): service worker sahifani boshqaradi; **Chrome o‘rnatish xatolari yo‘q** (`Page.getInstallabilityErrors` bo‘sh); manifest xatosiz; qobiq 36 fayl keshlangan; kirgan foydalanuvchi sahifalaridan keyin keshda API yo‘q; offlayn rejimda sahifani qayta yuklash “Internet yo‘q” ekranini beradi; internet qaytgach oddiy sahifalar ochiladi; sahifa xatosiz.

## Sinalmagan / mavjud emas
- **Push-bildirishnomalar yo‘q.** Web Push uchun VAPID kalit juftligi (maxfiy kalit serverda) va foydalanuvchi obunalarini saqlash kerak; kalitni egasi o‘zi yaratib `.env`/Render’ga kiritishi lozim. Hozir bildirishnomalar ilova ichida (qo‘ng‘iroqcha, har 30 soniyada yangilanadi) ishlaydi.
- Haqiqiy telefonda (Android Chrome, iOS Safari) o‘rnatish va offlayn rejim **sinalmagan** — faqat Chromium’da.
- iOS’da splash-ekran rasmlari yaratilmagan (oq/fon rangi bilan ochiladi). Android’da splash manifest’dagi ikonka va rangdan avtomatik.
- Offlayn rejimda buyurtma berish yoki chat yozish mumkin emas (ma’lumot serverda); faqat qobiq va “Internet yo‘q” ekrani.
- Biometrik (passkey) Face ID / Touch ID / Android barmoq izi uchun HTTPS manzil va haqiqiy qurilma kerak (PWA bilan bog‘liq emas, `docs/SECURITY_AUDIT.md`ga qarang).

## Telefon va planshetda ko‘rinish (2026-12-19)
Telefonda (≤ 767 px) chap panel o‘rniga **suzuvchi shisha pastki menyu** (asosiy 4–5 bo‘lim) va markazida logotip tugmasi — bosilsa **to‘liq ekranli bo‘limlar oynasi** (barcha bo‘limlar katta kartalarda, qidiruv bilan, bosganda animatsiya). Planshetda (768–1100 px) **ikonkali yon panel** (ustiga kelsa yozuv chiqadi, bosilgan bo‘lim silliq “tabletka” bilan almashadi). Kompyuterda suzuvchi shisha yon panel. Bo‘limlar orasida o‘tish brauzerning View Transitions imkoniyati bilan (qo‘llab-quvvatlamasa oddiy almashadi; “harakatni kamaytirish” yoqilgan bo‘lsa animatsiyasiz). `pwa.js` 9/9.

**Hali ham sinalmagan:** haqiqiy telefon (touch), iOS Safari’da pastki menyu va safe-area, Android’da o‘rnatish. APK/IPA emas — bu o‘rnatiladigan veb-ilova (PWA).
