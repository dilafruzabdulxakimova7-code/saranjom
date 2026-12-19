# Til hisoboti (O‘zbek · Русский · English)

## Qanday ishlaydi
| Qatlam | Tuzilma |
|---|---|
| Brauzer | Bitta lug‘at faylida har bir til: `frontend/js/i18n-ru.js`, `i18n-en.js` (kalit — o‘zbekcha matn). Komponentlarda matn faqat `t('...')` orqali. `core.js` → `t()`, `loc()` (katalog nomlari), `fmtDate()` (hafta kunlari), `money()` (so‘m / сум / UZS). |
| Server | `backend/app/messages_ru.py`, `messages_en.py` — xato va bildirishnoma matnlari; til `lang` cookie → `Accept-Language` bo‘yicha (`app/i18n.py`). |
| Katalog | `services`, `extras`, `areas` jadvallarida `name_uz/ru/en`, xizmatda `desc_uz/ru/en`; buyurtmada nomlar o‘sha paytdagi holatda saqlanadi (`service_name_en`, `area_name_en`, qo‘shimcha xizmatlar `name_en`). Administrator katalogda uchala tilni kiritadi. |
| Email | Tiklash va ro‘yxatdan o‘tish kodlari foydalanuvchi tilida (uz/ru/en). |
| Tanlov | Tugma emas, `<select>` (UZ/RU/EN) — sarlavhada; profilda ham. Tanlov cookie + localStorage + (kirgan bo‘lsa) profilga saqlanadi. |
| Manzillar | `/uz`, `/ru/login`, `/en/services` kabi manzillar tilni eslab qolib, ilovaning tegishli bo‘limiga o‘tkazadi (faqat shu sayt ichida). |
| Boshlang‘ich til | O‘zbekcha. Brauzer tili rus bo‘lsa — ruscha. Inglizcha — tanlov bilan (ko‘p qurilmada brauzer tili “en” bo‘lgani uchun avtomatik tanlanmaydi). |

## Qanday tekshirilgan
- `tests/test_frontend.py::test_every_t_literal_is_translated[ru|en]` — kodda yozilgan har bir `t('...')` matni ikkala lug‘atda bor.
- `tests/test_i18n.py` — inglizcha lug‘at ruscha lug‘atni to‘liq qoplaydi (`{n}` kabi joylar mos), serverdagi barcha xabarlar inglizcha mavjud, kirillitsa inglizcha matnga tushmagan; xato matni inglizcha keladi; katalog va buyurtma nomlari; email matnlari; eski baza migratsiyasi; `/uz` `/ru` `/en` manzillari.
- Brauzerda **barcha rolning barcha sahifasi** (anonim, mijoz, tozalovchi, arizachi, admin — 50 sahifa) inglizcha (1280 px) va ruscha (390 px) ochilib, tarjimasiz o‘zbekcha matn qidirildi: **topilmadi** (qolgan belgilar — foydalanuvchining ismi “Administrator” va demo ma’lumotdagi o‘zbekcha sharhlar, bular interfeys matni emas).

## Yangi qismlar (2026-12-19)
Sozlamalar (admin 10 kategoriya, foydalanuvchi 7 bo‘lim), batafsil panellar, ilova sahifasi, shartlar/maxfiylik, e’lon paneli — hammasi 3 tilda (160 dan ortiq yangi matn, ru+en). Administrator kiritadigan matnlar (shior, e’lon, shartlar, maxfiylik, manzil, ish vaqti) uchun **uch til maydoni** bor; bo‘sh til o‘zbekchaga tushadi. Brauzerda 50 sahifa en (1280) va ru (390) da qayta tekshirildi: tarjimasiz matn **0** (ruscha ro‘yxatdagi yagona “Administrator” — demo adminning ismi, tarjima emas).

## Cheklovlar (halol)
- Foydalanuvchi yozgan matn (sharh, izoh, tozalovchi haqidagi ma’lumot, manzil) tarjima qilinmaydi — qanday yozilgan bo‘lsa shunday ko‘rinadi.
- Demo ma’lumotdagi sharhlar o‘zbekcha.
- Administrator katalogda `name_en` ni bo‘sh qoldirsa, ingliz tilida o‘zbekcha nom ko‘rinadi (zaxira).
- CSV hisobot ustun nomlari (identifikatorlar) tilga bog‘lanmagan.
- Tarjimalar muallif tomonidan yozilgan; professional tilshunos tekshiruvidan o‘tmagan.
