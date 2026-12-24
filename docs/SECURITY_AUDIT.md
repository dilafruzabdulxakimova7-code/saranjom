# Xavfsizlik auditi — SARANJOM

Sana: 2026-12-16. Tekshirilgan asos: `5ce77ef` commit, branch `redesign/saranjom-2-ui`.
Hamma sinov lokal kompyuterda, vaqtinchalik bazada o‘tkazilgan. **Jonli sayt, Supabase va Render'ga hech qanday so‘rov yuborilmagan.**

Belgilar: **Tasdiqlangan** — sinab ko‘rilgan. **Koddan ko‘rilgan** — o‘qib aniqlangan, sinalmagan.

## Egasi bajarishi kerak (kod push qilinmaguncha jonli sayt eski holatda)

1. Supabase → Storage → `saranjom-data` → `db/app.db` ni yuklab, zaxira qilib qo‘ying.
2. Render → Environment: `SEED_DEMO=0`, `DEMO_MODE=0`, `ADMIN_EMAILS` = o‘z emailingiz, `ADMIN_PASSWORD` = uzun shaxsiy parol.
3. Shu hisob bilan kirib, `@saranjom.uz` demo hisoblarining hammasini bloklang; foydalanuvchilar ro‘yxati va jurnalda begona amal yo‘qligini tekshiring.
4. Gmail Apps Script ishlatilsa: u yerdagi `TOKEN` repodagi namunaviy matn emasligiga ishonch hosil qiling.

## Tuzatilgan

| # | Daraja | Muammo | Dalil | Tuzatish | Test (`backend/tests/test_security.py`) |
|---|---|---|---|---|---|
| S-01 | Kritik | `render.yaml` bilan joylangan saytda README'dagi parol orqali admin bo‘lib kirish mumkin edi | Tasdiqlangan: login 200, `/api/admin/users` 200 | Productionda ochiq parolli demo hisoblar bloklanadi; demo ma’lumot faqat shaxsiy `SEED_PASSWORD` bilan; demo tugmalari faqat lokalda; `SEED_DEMO=0` | `test_production_*`, `test_demo_data_needs_a_private_password_in_production` |
| S-02 | Kritik | Zaxirani tiklash xato bersa (tarmoq yoki HTTP 400), yangi demo baza yagona zaxira ustiga yozilardi | Tasdiqlangan: zaxira almashgan | Tiklab bo‘lmasa server ishga tushmaydi; tiklash muvaffaqiyatli bo‘lmaguncha yuklash yo‘q; fayl SQLite ekanligi tekshiriladi | `test_failed_restore_*`, `test_a_damaged_download_is_not_accepted` |
| S-03 | Yuqori | Telefonni boshqacha yozib, parolni cheksiz taxmin qilish mumkin edi | Tasdiqlangan: 25 urinishda 0 ta blok | Chegara akkaunt bo‘yicha | `test_phone_formatting_does_not_reset_the_per_account_limit` |
| S-04 | O‘rta | “Parolni unutdim” javobidan email ro‘yxatda bor-yo‘qligini bilish mumkin edi | Tasdiqlangan (test) | Javob bir xil; xat javobdan keyin, alohida oqimda yuboriladi | `test_forgot_answers_the_same_*`, `test_reset_email_is_sent_off_the_event_loop` |
| S-05 | O‘rta | Roli o‘zgartirilgan tozalovchi ommaviy ro‘yxatda qolar va taklif olardi | Tasdiqlangan (test) | So‘rovlarga `role='cleaner'` sharti | `test_a_demoted_cleaner_disappears_*` |
| S-06 | O‘rta | `.env.example` dan nusxa olinsa izoh matni qiymatga (jumladan `SECRET_KEY`) aylanardi | Tasdiqlangan (test) | Izohlar to‘g‘ri ajratiladi | `test_env_example_comments_do_not_become_values` |
| S-07 | O‘rta | `Dockerfile` da `APP_ENV` yo‘q: boshqa hostingda dev rejim ishlab, tiklash kodi javobda qaytardi | Koddan ko‘rilgan | Image standart holatda `APP_ENV=production`; `.dockerignore` qo‘shildi | yo‘q (konfiguratsiya; image yig‘ilmagan) |
| S-08 | Past | Tozalovchining shikoyati bo‘yicha xabar mijoz sahifasiga olib borardi | Tasdiqlangan (test) | Havola rolga qarab | `test_cleaner_is_told_about_their_complaint_*` |
| S-09 | O‘rta | Bekor qilingan buyurtmada tozalovchi mijoz telefoni va manzilini ko‘rishda davom etardi | Tasdiqlangan (test) | Bekor bo‘lgach tozalovchidan manzil, izoh va telefon yashiriladi; mijozdan tozalovchi telefoni yashiriladi | `test_documents.py::test_cancelled_booking_hides_contacts_*` |
| S-10 | Past | “Tasdiqlash” har bosilganda xabar va hodisa qayta yaratilardi | Tasdiqlangan: 3 bosish = 3 xabar | Faqat birinchi tasdiqlash yozadi | `test_documents.py::test_confirming_twice_notifies_once` |
| S-11 | Past | Rad etilgan arizachi qayta topshira olmasdi | Tasdiqlangan | `POST /api/cleaner/reapply` | `test_documents.py::test_rejected_applicant_can_apply_again` |
| S-12 | O‘rta | Email tasdiqlanmasdan akkaunt ochilardi va Supabase Auth'da “tasdiqlangan” bo‘lib yozilardi | Tasdiqlangan | Email sozlangan bo‘lsa 6 xonali kod (10 daqiqa, 5 urinish, bir martalik); Supabase'ga haqiqiy holat yoziladi | `test_auth.py` |
| S-13 | Past | Mashhur parollar (`Password1`, `Qwerty123`) va email nomidan yasalgan parollar qabul qilinardi | Tasdiqlangan (test) | Ro‘yxatdan o‘tish, tiklash va almashtirishda rad etiladi | `test_auth.py::test_well_known_passwords_*` |
| S-14 | Past | Muddati o‘tgan sessiyalar ro‘yxatda turardi; umumiy qurilmada kirish 7 kun saqlanardi | Tasdiqlangan | Sessiyaga muddat yozildi; “Meni eslab qol” o‘chirilsa 12 soat va brauzer yopilganda o‘chadi | `test_auth.py` |
| S-15 | O‘rta | Ochiq sessiya bilan joriy parolni cheksiz taxmin qilish mumkin edi (parol almashtirish, akkaunt o‘chirish) | Tasdiqlangan (test) | 15 daqiqada 20 urinish | `test_auth.py::test_guessing_the_current_password_is_limited` |

Yon ta’sirlar: (1) Supabase ishlamay qolsa sayt endi bo‘sh baza bilan emas, **umuman ochilmaydi**. (2) Email yuborilmasa foydalanuvchiga buni aytmaymiz, faqat logda ko‘rinadi.
| S-16 | Past | `.webp` rasmlar `application/octet-stream` bilan, gzip’da berilardi (Docker’ning minimal tasvirida `/etc/mime.types` yo‘q) | Tasdiqlangan (test) | MIME turlari kodda e’lon qilindi; rasm siqilmaydi, kun bo‘yi keshlanadi, kod esa har safar tekshiriladi | `test_pwa.py::test_images_have_the_right_type_*` |
| S-17 | Past | **O-07.** O‘z akkaunti bilan muvaffaqiyatli kirib turgan hujumchi IP urinish hisobini nollab, boshqa akkauntlarni cheksiz “sepishi” (password spraying) mumkin edi | Tasdiqlangan (test avval qizil edi) | IP bo‘yicha faqat **muvaffaqiyatsiz** urinishlar sanaladi, muvaffaqiyatli kirish hisobni tiklamaydi; to‘g‘ri foydalanuvchilar bir-birini bloklamaydi | `test_security.py::test_a_successful_login_does_not_refill_the_ip_failure_budget`, `::test_many_successful_logins_from_one_ip_are_never_throttled` |
| S-18 | O‘rta | **O-01 (kod tomoni).** Uvicorn `--forwarded-allow-ips='*'` bilan mijoz yozgan `X-Forwarded-For`ga ishonardi: har so‘rovda “yangi IP” bo‘lib barcha IP chegaralarini aylanib o‘tish mumkin edi | Tasdiqlangan (test avval qizil edi) | `--no-proxy-headers`; IP `TRUSTED_PROXY_HOPS=N` bo‘lsa sarlavhaning **o‘ngdan N-yozuvidan** olinadi (uni faqat o‘z proksimiz qo‘shadi), yozuv yetishmasa yoki IP bo‘lmasa — ulanish manzili | `test_security.py::test_client_ip_*` (3 ta) |
| S-19 | Past | Open Graph manzillari uchun `Host` sarlavhasi HTML’ga yozilishi mumkin edi (yangi funksiya) | Tasdiqlangan (test) | `PUBLIC_URL` ustun; bo‘lmasa host faqat `harf/raqam/nuqta/tire[:port]` bo‘lsa olinadi, aks holda `localhost` | `test_discovery.py::test_a_forged_host_header_cannot_inject_markup` |
| S-20 | O‘rta | “Ma’lumotlarimni yuklab olish” tozalovchiga buyurtmaning **umumiy narxini** (`price_total`) berardi, ilovada esa u faqat o‘z ulushini ko‘radi — platforma komissiyasi hisoblab chiqarilishi mumkin edi (yangi funksiyada topildi, hech qachon jonli saytda bo‘lmagan) | Tasdiqlangan (test avval qizil edi) | Eksport ilovadagi ko‘rinishga tenglashtirildi: mijozga `price_total`, tozalovchiga faqat `cleaner_payout` | `test_account_settings.py::test_a_cleaners_export_does_not_reveal_the_platform_commission` |

## Ochiq (hali tuzatilmagan)

| # | Daraja | Muammo | Dalil | Reja |
|---|---|---|---|---|
| O-01 | O‘rta (qoldiq) | Kod tuzatildi (S-18). Qoldiq: Render proksi zanjiri **jonli tekshirilmagan** — `render.yaml`da `TRUSTED_PROXY_HOPS=1` **taxmin** (Render haqiqiy IP’ni oxiriga qo‘shadi deb). Kam qo‘yilsa foydalanuvchilar bir IP’da guruhlanadi (xavfsiz, lekin qattiq), ko‘p qo‘yilsa soxtalashtirish ochiladi | Kod: tasdiqlangan; Render: sinalmagan | Joylagandan keyin `docs/RELEASE_CHECKLIST.md` 7-band bo‘yicha tekshirish (egasi) |
| O-02 | O‘rta | Email sozlanmagan hostingda yoki `REQUIRE_EMAIL_CODE=0` bo‘lsa, email tasdiqlanmasdan ro‘yxatdan o‘tiladi | Koddan ko‘rilgan | Email relay sozlanishi kerak (egasi) |
| O-03 | Past | O‘chirilgan akkauntlarning Supabase Auth yozuvi qoladi (`usersync.py`) | Koddan ko‘rilgan | Keyingi ish |
| O-05 | Past | SQLite so‘rovlari asosiy oqimda bajariladi (parol xeshi endi alohida oqimda) | Koddan ko‘rilgan | Performance bosqichi |
| O-06 | Past | 20 ta noto‘g‘ri urinish bilan begona akkauntni 15 daqiqaga bloklab qo‘yish mumkin (passkey bilan kirish bunga bog‘liq emas) | Tasdiqlangan | Passkey yumshatdi |
| O-11 | Past | Sinov karta to‘lovi hostingda yoqiq (`DEMO_MODE=1`) | Koddan ko‘rilgan | Haqiqiy mijozlar kelganda `0` — egasining qarori |

## Yangi funksiya: hujjat yuklash (4-bosqich)

| Xavf | Himoya |
|---|---|
| Zararli fayl (HTML, skript) | Tur fayl mazmunidan aniqlanadi: faqat JPG, PNG, WEBP, PDF; `nosniff`; fayl nomi tasodifiy |
| Begona hujjatni ko‘rish | Faqat egasi va administrator; boshqalarga 404; admin ko‘rgani jurnalga yoziladi |
| Katta fayl | 8 MB; 64 KB dan katta so‘rov faqat shu yo‘lda; soatiga 30 ta yuklash |
| Saqlash | Supabase yoqilgan bo‘lsa yopiq bucket'da; yuklanmasa “saqlandi” deyilmaydi |
| O‘chirish | Egasi o‘chira oladi; akkaunt o‘chirilsa fayllar va “o‘zim haqimda” matni ham o‘chadi |

Cheklov: fayl ichidagi zararli kod (masalan PDF skripti) skaner bilan tekshirilmaydi; rasm serverda qayta kodlanmaydi. Jonli Supabase Storage bilan sinalmagan (testda soxta javoblar).

## Passkey (WebAuthn / FIDO2, 6-bosqich)

| Nima | Qanday |
|---|---|
| Biometriya | Qurilmada tekshiriladi; serverga faqat ochiq kalit va imzo keladi |
| Tekshiruv | `webauthn` kutubxonasi: sayt manzili, RP ID, bir martalik challenge (5 daqiqa), imzo, hisoblagich, biometriya/PIN majburiy |
| Qo‘shish | Joriy parol talab qilinadi; 10 tagacha |
| O‘chirish | Profilda; parol email orqali tiklansa yoki akkaunt o‘chirilsa hammasi o‘chadi |
| Parol | Zaxira yo‘l sifatida qoladi |

Qoldiq xavf: passkey `PUBLIC_URL` manziliga bog‘lanadi — domen almashsa foydalanuvchilar qayta qo‘shishi kerak. Haqiqiy telefon (Face ID, Android barmoq izi) va Windows Hello bilan **sinalmagan**, Chromium virtual autentifikatori bilan sinalgan.

## Yangi funksiyalar xavfsizligi (7–10-bosqichlar)

| Funksiya | Xavf | Chora | Tekshiruv |
|---|---|---|---|
| Oldin/keyin suratlari | Begona odamning uy suratini ko‘rish | `GET /api/booking-photos/{id}` faqat buyurtma mijozi, biriktirilgan tozalovchi va administratorga; qolganlarga 404; `Cache-Control: private, no-store` | `test_progress.py::test_strangers_cannot_open_or_change_photos` |
| Surat yuklash | Zararli fayl, cheksiz yuklash | Tur fayl mazmunidan aniqlanadi (faqat JPEG/PNG/WEBP; PDF ham emas), nomi tasodifiy, hajm `MAX_IMAGE_MB`, bir turda 6 ta, soatiga 30 ta yuklash, faqat qabul qilingan/bajarilayotgan ishga | `test_only_images_within_limits_*` |
| Suratlar va hisobni o‘chirish | Mijoz uyining suratlari qolib ketishi | Mijoz akkauntini o‘chirsa, buyurtmalaridagi suratlar fayli va yozuvi ham o‘chadi (Supabase’da ham) | `test_deleting_the_customer_account_erases_photos_*` |
| Tozalash ro‘yxati | Boshqa tozalovchi yoki mijoz belgilashi | Faqat biriktirilgan tozalovchi, faqat ish boshlangandan keyin; noma’lum band 404 | `test_only_the_assigned_cleaner_ticks_items_*` |
| Tahlil sahifasi | Moliyaviy ma’lumot oshkor bo‘lishi | `/api/admin/analytics` faqat admin (401/403 testda); davr faqat 7/30/90 | `test_analytics.py::test_only_admin_sees_analytics` |
| Jadval va daromad | Boshqa tozalovchi ma’lumoti | Faqat o‘zining ishlari; mijoz va anonim rad etiladi; sana tekshiriladi | `test_cleaner_pages.py` |
| Ctrl+K paneli | Foydalanuvchi qidirishda ma’lumot oqishi | Mavjud `/api/admin/users` ishlatiladi (faqat admin); boshqa rollar uchun faqat sahifa havolalari. Panel matnni `html` shabloni orqali ekranlaydi (XSS) | `palette_e2e` (brauzer) |
| PWA keshi | Shaxsiy ma’lumot qurilmada qolishi | Service worker `/api/*` ga tegmaydi, `no-store` javoblar keshlanmaydi; keshda faqat statik kod va rasmlar | `test_pwa.py` + brauzer tekshiruvi |
| Passkey tugmasi va profil kartasi | Soxta funksiya | Haqiqiy WebAuthn oqimi (6-bosqich); brauzer qo‘llamasa tugma ko‘rsatilmaydi | `test_passkeys.py`, `passkey_e2e` |

**Eslatma:** yuqoridagi barcha tekshiruvlar lokal serverda, test ma’lumotlari bilan bajarilgan. Jonli saytdagi Supabase Storage bilan surat yuklash (hujjatlar bilan bir xil yo‘l) **sinalmagan**.

## Yaxshi ishlayotgan joylar

scrypt parol xeshi; httpOnly + SameSite cookie; sessiyani serverda bekor qilish; rol har so‘rovda bazadan olinadi; CSRF sarlavhasi; qat’iy CSP; narx faqat serverda; manzil faqat buyurtmani olgan tozalovchiga; HTML shablon avtomatik escape qiladi; `users_view` da RLS yoqilgan.

## Tekshirilmagan

Jonli Render/Supabase sozlamalari; Docker image yig‘ilishi; bog‘liqliklar CVE skaneri; yuklama sinovi; Gmail relay'ning joylangan nusxasi.


## Yangi imkoniyatlar yuzasi (2026-12-19: sozlamalar, batafsil panellar, ma’lumot yuklab olish)

| Yangi yo‘l | Kim | Himoya |
|---|---|---|
| `GET/PUT /api/admin/settings/{group}`, `POST …/reset`, `GET /api/admin/settings/all` | faqat admin | `require("admin")`; har guruh Pydantic modeli (tur, oraliq, uzunlik); noma’lum guruh 404; har o‘zgarish `audit` jurnalida (qaysi kalitlar) |
| `GET /api/admin/system`, `POST …/test-email`, `POST …/backup` | faqat admin | Maxfiy qiymatlar (kalit, parol, token) javobga **kirmaydi**, faqat “sozlangan/yo‘q”; test xat **faqat adminning o‘z emailiga**, soatiga 5 ta |
| `GET /api/public/content?doc=terms|privacy` | hamma | Faqat ikki hujjat nomi; matn HTML sifatida emas, `html` shabloni orqali **ekranlanib** chiqariladi (XSS yo‘q); e’lon va shior ham shunday |
| `GET/PUT /api/account/prefs`, `GET /api/account/export` | kirgan foydalanuvchi | Faqat **o‘z** ma’lumoti (boshqa id qabul qilinmaydi); eksportda parol xeshi, boshqa odamlarning ma’lumoti, sessiya tokenlari yo‘q; tozalovchiga umumiy narx/komissiya emas, faqat o‘z ulushi (S-20); attachment sifatida |
| `GET /api/admin/analytics/jobs` | faqat admin | `kind/weekday/hour/date/days` tekshiriladi (422), qatorlar soni cheklangan |
| `/robots.txt`, `/sitemap.xml`, `/` (Open Graph) | hamma | `/api/` qidiruvdan yopiq; sarlavhadan kelgan matn tekshiriladi (S-19) |

Qoidalar server tomonida majburlanadi (frontend yashirgani yetarli emas): texnik ishlar rejimida buyurtma 503, minimal summa 422, faol buyurtmalar limiti 409, yopiq ro‘yxatdan o‘tish 403, hujjatsiz ariza tasdiqlanmaydi 409, bildirishnoma o‘chirilsa yozilmaydi. Bildirishnoma sozlamalari faqat chat va yangi takliflarga ta’sir qiladi — buyurtma holati va xavfsizlik xabarlari o‘chirilmaydi.

## Joylashuv, hisob-kitob va shartnomalar (2026-12-19)

| Yangi yo‘l | Kim | Himoya |
|---|---|---|
| `POST/DELETE /api/bookings/{id}/location` | faqat biriktirilgan tozalovchi | qabul qilingan/bajarilayotgan ish va ruxsat etilgan vaqt oynasi (409); koordinata chegarasi (422); 30 so‘rov/daqiqa; `demo` belgisi faqat `DEMO_MODE`da; admin o‘chirsa 403 |
| `GET /api/bookings/{id}/tracking` | buyurtma tomonlari va admin | begonaga 404; faqat **oxirgi nuqta** (tarix yo‘q) |
| `GET /api/admin/map` | admin | `require("admin")` |
| `GET /api/payments`, `GET /api/cleaner/balance` | o‘z egasi | faqat o‘z yozuvlari; tozalovchiga mijoz narxi chiqmaydi |
| `GET/POST /api/admin/payouts…` | admin | summa qoldiqdan oshmaydi va yo‘nalishi mos (409), bitta tranzaksiya, audit jurnali |
| `GET /api/bookings/{id}/contract` / `act` | contract: mijoz va admin; act: tomonlar va admin | tozalovchiga shartnoma (mijoz narxi) berilmaydi, dalolatnomada faqat o‘z ulushi |
| `GET/POST /api/agreements/partner` | tozalovchi | faqat o‘zi uchun; versiya, vaqt, IP saqlanadi |

**Maxfiylik:** aniq manzil nuqtasi taklif bosqichida tozalovchiga ko‘rsatilmaydi; joylashuv ish tugashi, bekor qilinishi, almashtirish, bloklash va akkaunt o‘chirilishida o‘chiriladi, 1 kundan eski yozuvlar tozalanadi. `Permissions-Policy` endi `geolocation=(self)`; CSP `img-src`ga faqat `https://tile.openstreetmap.org` qo‘shildi. Xarita yoqilgan bo‘lsa, foydalanuvchining IP manzili OpenStreetMap serveriga ko‘rinadi (maxfiylik matnida yozilgan, admin o‘chirishi mumkin). Service worker tashqi manzillarni keshlamaydi.

Bu bo‘lim lokal testlar bilan tekshirilgan (`backend/tests/test_locations.py`, `test_billing.py`, `test_contracts.py`); mustaqil penetratsiya sinovi o‘tkazilmagan.

## Demo qum maydoni va mijoz IP’si (2026-12-24)
| Yuza | Himoya | Tekshiruv |
|---|---|---|
| Ochiq parolli demo hisoblar productionda | Alohida demo baza; sessiya tokenidagi imzolangan `dm` belgisi so‘rovni demo bazaga yo‘naltiradi; asosiy bazada demo hisob yaratilmaydi | `tests/test_sandbox.py`: demo admin haqiqiy foydalanuvchilarni ko‘rmaydi, demo buyurtma asosiy bazaga yozilmaydi |
| Demo hisobni buzish | Parol almashtirish va akkauntni o‘chirish demo hisobga taqiqlangan (403); baza vaqti-vaqti bilan tiklanadi | testda |
| Demo bazadan tashqariga chiqish | Email yuborilmaydi, fayl bulutga yuklanmaydi, test karta faqat demo bazada | testda |
| Demo kirish orqali tizimni charchatish | IP bo‘yicha daqiqasiga 60 ta; demo kirish haqiqiy foydalanuvchilarning urinish hisobiga ta’sir qilmaydi | testda |
| Hamma foydalanuvchi bitta IP bo‘lib qolishi (Cloudflare chekkasi) | `CLIENT_IP_HEADER` chekka yozgan sarlavhadan oladi; Sozlamalar → Tizim’da «Sizning IP» ko‘rinadi | testda; jonli tekshiruv: Unknown (joylagandan keyin) |
