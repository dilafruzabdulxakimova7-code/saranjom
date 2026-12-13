# Funksional kamchiliklar tahlili

Holat ustunlari auditdan oldingi (1.0) holatni bildiradi. ✅ bor · ◐ qisman · ✗ yo‘q.
Har bir ✗/◐ uchun kerakli qatlam: **D** baza, **A** API, **U** interfeys.

## Mijoz

| Talab | 1.0 | Kerak |
|---|---|---|
| Dashboard (salom, faol buyurtma, keyingi sana, soni, sarflangan, sevimlilar, tezkor buyurtma, bildirishnomalar) | ✗ | A U |
| Yangi buyurtma (8 bosqich) | ◐ 3 bosqich | U |
| Buyurtmalarim: qidiruv, filtr | ◐ | A U |
| Tafsilot + timeline | ◐ ro‘yxat | U |
| Mijoz tasdiqlashi (“Ishni qabul qildim”) | ✗ | D A U |
| Manzillar alohida sahifa | ◐ profil ichida | U |
| Sevimli xizmatlar | ✗ | D A U |
| Xabarlar (barcha chatlar) | ✗ | D A U |
| Sharhlarim | ✗ | A U |
| To‘lovlar tarixi | ✗ | A U |
| Xavfsizlik (parol, boshqa qurilmalardan chiqish) | ✗ | U (Supabase Auth) |

## Tozalovchi

| Talab | 1.0 | Kerak |
|---|---|---|
| Dashboard (bugungi ishlar, kutilayotgan, bajarilgan, daromad, reyting, jadval) | ✗ | A U |
| Yangi / mening buyurtmalarim / tafsilot | ✅ | U qayta dizayn |
| Jadval va hududlar alohida sahifa | ◐ bitta sozlama | U |
| Xizmat turlarini tanlash | ✗ | D A U |
| Ish jarayonini belgilash (vazifalar ro‘yxati) | ✗ | D A U |
| Yakuniy hisobot | ✗ | D A U |
| Reytinglar sahifasi | ◐ daromad ichida | U |
| Xabarlar | ✗ | A U |
| Hujjatlar (yuklash va admin tekshiruvi) | ✗ | D A U |
| Ommaviy profilga rozilik | ✗ | D A U |
| Xavfsizlik | ✗ | U |

## Admin

| Talab | 1.0 | Kerak |
|---|---|---|
| Dashboard ko‘rsatkichlari (bugungi, faol, bekor, reyting…) | ◐ | A U |
| Grafiklar: kunlik/haftalik/oylik, xizmat, hudud, daromad | ◐ faqat 14 kun | A U |
| Mijozlar va tozalovchilar alohida sahifa, tafsilot | ◐ bitta ro‘yxat | A U |
| Narxlar va hududlar alohida | ◐ katalog ichida | U |
| To‘lovlar | ✗ | A U |
| Reytinglar moderatsiyasi (yashirish, saytga chiqarish) | ✗ | D A U |
| Chatlarni nazorat qilish | ✗ | A U |
| Xodim hujjatlarini tekshirish | ✗ | D A U |
| Audit jurnali o‘qiladigan ko‘rinishda | ◐ | U |

## Umumiy

| Talab | 1.0 | Kerak |
|---|---|---|
| Real vaqtda yangilanish | ◐ polling | D (publication) U |
| Toast, tasdiqlash oynasi, breadcrumb, jadval, filtr, saralash, sahifalash | ◐ | U |
| Ommaviy: tozalovchilar vitrinasi, mijoz fikrlari, oldin/keyin | ✗ | D A U |
| Fotosuratlar va yuklanmaganda zaxira | ✗ | U |

Super Admin: hozir kerak emas. Kelajak uchun rol tekshiruvi bitta joyda (`common/auth.ts`) qoladi; alohida
vakolatlar jadvali shu guard’ga qo‘shiladi, controller’lar o‘zgarmaydi.
