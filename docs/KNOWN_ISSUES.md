# Ma’lum kamchiliklar va qilinmagan ishlar

Sana: 2026-12-13.

## Eng avval bajarilishi kerak

Quyidagilar yozilgan, lekin **hali ishga tushirilmagan** (foydalanuvchi sinovni to‘xtatishni so‘ragan, chunki
kompyuterda boshqa loyiha ishlayotgan edi):

- `20261215000100_no_direct_reads.sql` migratsiyasi hech bir bazaga qo‘llanmagan.
- Maxfiylik tuzatishlari ([SECURITY.md](SECURITY.md) S8–S10) va ularning testlari ishga tushirilmagan; tuzatishdan
  keyin typecheck, lint va build ham qilinmagan.
- Zaxira skriptiga qo‘shilgan hujjatlar papkasi sinalmagan.

## Hali qilinmagan / tekshirilmagan

- **Internetga chiqarilmagan.** Demo manzil yo‘q. Buning uchun sizning GitHub, Supabase, Render hisobingiz kerak
  ([DEPLOYMENT.md](DEPLOYMENT.md)).
- GitHub Actions hali bir marta ham ishga tushmagan (birinchi push’da ishlaydi).
- Haqiqiy SMTP orqali xat yuborish sinalmagan — faqat lokal test pochtasi.
- Haqiqiy telefonda sinalmagan. PWA va mobil ko‘rinish faqat Chromium (Pixel 7 emulyatsiyasi) da; iPhone/Safari
  va Firefox sinalmagan.
- Push xabarning qurilmaga yetib borishi sinalmagan.
- Yuklama/tezlik testi va maxsus imkoniyatlar (accessibility) auditi o‘tkazilmagan.
- 320–1920 kengliklarning hammasida to‘liq ko‘rik o‘tkazilmagan: kabinetlar 390 va 1440 px da, buyurtma oqimi
  320, 390 va 1440 px da tekshirilgan.
- Lokal bazada avtomatik testlardan qolgan ma’lumot bor, shuning uchun admin grafiklari haqiqiyga o‘xshamaydi.
- Docker image va `docker-compose` (VPS yo‘li) sinalmagan.
- Mustaqil xavfsizlik tekshiruvi (pentest) yo‘q — [SECURITY.md](SECURITY.md) dagi qolgan xavflarga qarang.

## Funksional cheklovlar

- Onlayn to‘lov yo‘q: naqd va faqat sinov kartasi. Payme/Click uchun tadbirkor hisobi kerak.
- SMS yo‘q. Email faqat kirish kodlari uchun; buyurtma xabarlari ilova ichida va push orqali.
- Chat va ro‘yxatlar har bir necha soniyada yangilanadi (real vaqtli ulanish yo‘q).
- Tozalovchining haftalik jadvali faqat admin uchun maslahat: yangi ish xabari hududdagi hamma faol
  tozalovchiga boradi.
- Tozalovchi kelmay qolsa avtomatik choralar yo‘q: admin **Analitika → Kechikayotgan ishlar** dan ko‘rib,
  boshqasini tayinlaydi.
- Admin ro‘yxatlarining ba’zilari (arizalar, shikoyatlar, murojaatlar) eng so‘nggi 100 tagacha ko‘rsatadi.
- Foydalanuvchi o‘z hisobini o‘zi o‘chira olmaydi.
- Maxfiylik siyosati va shartlar — namuna matn, huquqshunos tasdig‘i kerak.

## Bepul tarif cheklovlari

- API 15 daqiqa jimlikdan keyin uxlaydi: birinchi so‘rov ~1 daqiqa kutadi. 24/7 kafolat yo‘q.
- Supabase Free 1 hafta faoliyatsizlikda to‘xtaydi, avtomatik zaxira qilmaydi.
- 500 MB baza, 1 GB rasm. Rasmlar yuklashdan oldin kichraytiriladi, lekin joyni kuzatib turing.
- Gmail SMTP: kuniga taxminan 500 xat.
