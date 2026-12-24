# Tezlik (2026-12-24)

Maqsad: telefonda, sekin tarmoqda ham sahifa tez ochilsin. O‘lchov har safar bir xil sharoitda olindi:
Chromium, telefon ekrani (390×844), **sekin 4G** (1,6 Mbit/s, 150 ms kechikish), **protsessor 4 marta sekinlashtirilgan**, xizmat ishchisi o‘chiq (ya’ni birinchi tashrif).
«Tayyor» — sahifa sarlavhasi ekranda paydo bo‘lguncha o‘tgan vaqt.

| Sahifa | Oldin | Keyin | Yuklangan hajm (oldin → keyin) |
|---|---|---|---|
| Bosh sahifa (mehmon) | 3,5 s | 2,5 s | 253 KB → 121 KB |
| Kirish sahifasi (mehmon) | 2,8 s | 1,6 s | 254 KB → 123 KB |
| Mijoz kabineti (kirgan) | 3,0 s | 2,4 s | 237 KB → 147 KB |
| Tozalovchi kabineti | 3,1 s | 2,5 s | 237 KB → 151 KB |
| Administrator paneli | 3,0 s | 2,4 s | 235 KB → 159 KB |
| Qaytib kelgan mijoz / administrator (bo‘lim oldindan yuklanadi) | 3,0 s | 2,2 s / 2,3 s | |

Raqamlar bir o‘lchovdan ±0,2 s farq qilishi mumkin (har biri bitta yugurish). Ruscha tilda lug‘at (+30 KB) qo‘shiladi.

Server tomoni allaqachon tez edi: asosiy so‘rovlar 15–45 ms (`/api/bookings` eng og‘iri, 50 ta yozuvgacha cheklangan).

## Nima o‘zgardi

1. **Til lug‘ati faqat tanlangan til uchun yuklanadi.** O‘zbekcha matn kodning o‘zida kalit sifatida turadi, shuning uchun o‘zbek tilidagi foydalanuvchi 55 KB (gzip) ruscha va inglizcha lug‘atni yuklamaydi. `index.html`dagi `theme.js` esa kerakli lug‘atni oldindan so‘rab qo‘yadi.
2. **Rol bo‘limlari kerak bo‘lganda yuklanadi.** Mehmon admin va tozalovchi kodini (≈170 KB, siqilmagan) yuklab olmaydi. Bo‘limlar jadvali `frontend/js/early.js` da; har bo‘limning ro‘yxatida fayllarning import zanjiri ham bor, shuning uchun ular zanjir bo‘lib emas, bir to‘lqinda parallel keladi.
3. **Birinchi so‘rovlar kodni kutmaydi.** `early.js` sahifa chizilishidan oldin `/api/auth/me` va `/api/catalog` so‘rovlarini yuboradi; `core.js` javobni bir marta oladi (muvaffaqiyatsiz bo‘lsa odatdagi so‘rov yuboriladi).
4. **Qaytib kelgan foydalanuvchining bo‘limi oldindan yuklanadi** (oxirgi rol brauzerda `sjRole` sifatida eslab qolinadi; bu faqat ishora, ruxsat serverda tekshiriladi).
5. **Xizmat ishchisi** qobiqni (~44 fayl) sahifa to‘liq chizilgandan 1,5 s keyin keshlay boshlaydi: birinchi ochilish tarmog‘ini band qilmaydi.
6. Kirish oynasidagi demo tablari va administrator KPI kartalari kengaytirildi (katta summalar bir qatorga sig‘adi).

## Himoya

`backend/tests/test_frontend.py`: lug‘atlar statik import qilinmaydi; har bo‘lim o‘z import zanjirini to‘liq sanaydi; har marshrut o‘zini yuklaydigan bo‘limga kiradi; `index.html` aynan birinchi sahifa uchun kerak modullarni oldindan yuklaydi (admin kodini emas). Yangi `views-*.js` qo‘shsangiz va test qizarsa, `early.js` dagi jadvalga qo‘shing.

## Hali qilinmagan

- JS/CSS fayllari tarmoq-birinchi strategiya bilan beriladi (har ochilishda ETag tekshiruvi, odatda 304). Fayl nomiga versiya qo‘shish (build bosqichi) bo‘lmagani uchun «eskirgan holda ko‘rsat» strategiyasi olinmadi: bir necha fayldan iborat dasturda eski va yangi versiya aralashib qolishi mumkin.
- Haqiqiy telefon va haqiqiy tarmoqda o‘lchanmagan; yuqoridagi raqamlar sinov sharoitidagi taqqoslash uchun.
