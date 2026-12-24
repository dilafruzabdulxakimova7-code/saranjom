# Yakuniy sifat hisoboti

## Yangilanish: 2026-12-20 (xarita, to‘lovlar, shartnomalar, maket)

Lokal serverda, demo ma’lumot bilan. Commit, push va deploy qilinmagan.

| Tekshiruv | Natija |
|---|---|
| `pytest` | **304 o‘tdi, 0 xato** (2026-12-24; qum maydoni, tezlik va katalog testlari qo‘shildi) |
| `tracking.js` (xarita, joylashuv ulashish va to‘xtatish, manzil nuqtasi, chop etish, shartnoma, hisob-kitob) | **15/15** |
| `sidebar.js` (menyuni yig‘ish: uch rol, kompyuter, planshet, past ekran) | **42/42** |
| Eski brauzer testlari (settings, drawers, palette, wizard, passkey, pwa, dashboards, applicant, progress, auth) | hammasi o‘tdi |
| `layout-audit.js` (8 kenglik × 3 til × hamma rol) | 1656 ko‘rinish, **0 topilma** (boshida 868 qayd, ko‘pi tekshirgichning yolg‘on signali) |
| `performance.js` | LCP 220–370 ms, CLS 0.000 |

Tekshirilmagan: haqiqiy telefon qurilmalari, haqiqiy GPS bilan yo‘lda yurish, real email yuborish, jonli server.

Pastdagi bo‘limlar 2026-12-19 dagi avvalgi bosqichga tegishli.

Sana: 2026-12-19. Branch: `release/saranjom-glass` (commit qilinmagan). Barcha tekshiruv **lokal** serverda, demo ma’lumot bilan; jonli sayt, Render, Supabase, Docker tegilmagan.

## Avtomatik testlar — `pytest`: **235 o‘tdi, 0 xato** (~2 daqiqa)
| Fayl | Soni | Nima |
|---|---|---|
| `test_api.py` | 35 | Buyurtma hayot sikli, rollar, narx, maxfiylik (asosiy biznes mantiq saqlangan) |
| `test_security.py` | 27 | Demo akkauntlar, admin tayinlash, zaxira, tezlik cheklovlari, **IP aniqlash (`X-Forwarded-For`)**, muvaffaqiyatli kirish hisobni tiklamasligi |
| `test_auth.py` | 19 | Email kodi, “meni eslab qol”, sessiyalar, parol qoidalari, parolni taxmin qilish |
| `test_documents.py` | 19 | Hujjat yuklash, ko‘rish huquqi, arizani qayta topshirish |
| `test_i18n.py` | 16 | Uch til to‘liqligi, server xabarlari, katalog, eski bazani yangilash, `/uz /ru /en` |
| `test_passkeys.py` | 15 | **Haqiqiy kalit bilan imzolaydigan dasturiy qurilma**: qo‘shish, kirish, takroriy imzo, soxta imzo, boshqa sayt, hisoblagich |
| `test_levels.py` | 13 | Darajalar |
| `test_progress.py` | 10 | Tozalash ro‘yxati, suratlar, ruxsatlar, demo ma’lumot |
| `test_design.py` | 10 | WCAG kontrast (ikkala mavzu), ranglar faqat tokenlardan |
| `test_pwa.py` | 9 | Manifest, ikonkalar, offlayn qobiq, API keshlanmaydi, MIME va kesh sarlavhalari |
| `test_analytics.py` | 11 | Admin tahlili (aniq qatorlardan hisoblangan raqamlar), batafsil ro‘yxatlar, odam profili, faqat admin |
| `test_site_settings.py` | 25 | **Admin sozlamalari**: har guruh, noto‘g‘ri qiymat rad etiladi, qoidalar serverda majburlanadi (texnik ishlar, minimal summa, bekor qilish foizi, buyurtmalar limiti, yopiq ro‘yxatdan o‘tish, hujjat talabi), e’lon, shartlar matni, tizim holati sirlarni oshkor qilmaydi |
| `test_account_settings.py` | 5 | Foydalanuvchi sozlamalari, bildirishnoma tanlovi, ma’lumotni yuklab olish (faqat o‘zi, sirsiz; **tozalovchiga komissiya ko‘rinmaydi**) |
| `test_discovery.py` | 7 | `robots.txt`, `sitemap.xml`, Open Graph (mutlaq manzil), soxta `Host` HTML’ga kirmaydi |
| qolganlari | 14 | Jadval/daromad, mijoz paneli, hisobot, frontend (har `t('...')` uch tilda) |

## Brauzer (Chromium) tekshiruvlari — `e2e/`
| Skript | Natija |
|---|---|
| `auth.js` (kirish, ro‘yxat, OTP, sessiya, parol, 3 til, demo tugmasi maydonlarni to‘ldirishi) | **40/40** |
| `passkey.js` (haqiqiy WebAuthn, virtual autentifikator) | **13/13** |
| `progress.js` (jonli ro‘yxat, suratlar, kuzatuv, chek, qayta buyurtma) | **20/20** |
| `wizard.js` (buyurtma ustasi) | **10/10** |
| `palette.js` (Ctrl+K) | **11/11** |
| `pwa.js` (o‘rnatish, offlayn, keshlanmaslik) | **9/9** |
| `dashboards.js` (3 rol paneli) | **38/38** |
| `drawers.js` (batafsil yon panellar, klaviatura, fokus, telefonda pastki oyna) | **28/28** (5 ketma-ket yurgizishda barqaror) |
| `settings.js` (admin 10 kategoriya, saqlash, e’lon, texnik ishlar; foydalanuvchi sozlamalari) | **35/35** |
| `applicant.js` | **16/16** |
| `i18n-crawl.js` (50 sahifa, en 1280 va ru 390) | tarjimasiz matn **0** (ruscha ro‘yxatdagi “Administrator” — demo adminning ismi) |
| `responsive-audit.js` (uz light 320/390/768/1280 + oldingi keng yurgizishlar) | gorizontal skroll **0**, o‘ng chetdan chiqish **0**, kontrast **0**, nomsiz tugma **0**, 16 px dan kichik maydon **0** — `RESPONSIVE_TEST_REPORT.md` |

## Tezlik (lokal, throttling’siz — nisbiy ko‘rsatkich)
Bosh sahifa: 42 fayl, ≈606 KB (JS 394 KB siqilmagan, CSS 112 KB, rasmlar AVIF ≈ 90 KB); **LCP ≈ 0.3–0.7 s, CLS 0.000** (3 sahifa, desktop va telefon). Rasmlar `<picture>` (AVIF/WebP, 480/960/1600), `loading="lazy"`, o‘lchami yozilgan (CLS yo‘q); statik fayllar: rasm 1 kun keshlanadi, kod har safar ETag bilan tekshiriladi; `modulepreload`. Haqiqiy tarmoqda (3G/4G) o‘lchanmagan.

## Talablar bo‘yicha holat
| Talab | Holat |
|---|---|
| Audit → reja → bosqichma-bosqich | Bajarildi (11 bosqich, `REDESIGN_REPORT.md`) |
| Dizayn tizimi, light/dark | Bajarildi; WCAG kontrast testlar bilan |
| Rol kabinetlari (admin, mijoz, tozalovchi, arizachi) | Bajarildi; frontend **va backend** ruxsatlari testlangan |
| Rasmlar, animatsiyalar | Litsenziyali rasmlar, animatsiya (harakatni kamaytirish hurmat qilinadi) |
| Kirish/ro‘yxat: ko‘rsatish/yashirish, eslab qolish, tiklash, OTP, passkey | Bajarildi. **Google** va **SMS** — yo‘q (`KNOWN_ISSUES.md`) |
| Xavfsizlik auditi | `SECURITY_AUDIT.md`: 16 ta tuzatilgan, ochiqlari ro‘yxatda |
| Passkey/biometriya | **Haqiqiy** (server imzoni tekshiradi). Haqiqiy qurilmada sinalmagan |
| Uch til | Bajarildi (`I18N_REPORT.md`) |
| Responsive 320–1920 | Bajarildi (`RESPONSIVE_TEST_REPORT.md`) |
| PWA | O‘rnatiladi, offlayn qobiq. Push yo‘q (`PWA_REPORT.md`) |
| Performance | Rasm, kesh, preload; DB so‘rovlari o‘zgartirilmadi (SQLite, kichik hajm) |
| Accessibility | Klaviatura, nomlar, h1, kontrast, fokus, `aria-live`, harakatni kamaytirish; ekran o‘quvchi bilan **sinalmagan** |

## Nima buzilmagani
Eski testlar (biznes mantiq) o‘zgarishsiz o‘tadi; faqat ustunlar qo‘shildi (migratsiya haqiqiy eski bazada sinalgan: qatorlar soni teng, butunlik “ok”). Foydalanuvchining `backend/scripts/gmail_relay.gs` dagi o‘zgarishi saqlangan.

## Jonli saytga chiqarishdan oldin
`docs/SECURITY_AUDIT.md` boshidagi egasi uchun ro‘yxat; `.env`/Render o‘zgaruvchilari (`ADMIN_EMAILS`, `ADMIN_PASSWORD`, `SEED_DEMO=0`, `DEMO_MODE=0`, `PUBLIC_URL` HTTPS, `REQUIRE_EMAIL_CODE`); bazani zaxiralash.
