# Ma’lum kamchiliklar va qilinmagan ishlar

Sana: 2026-12-15.

## Demo muhit

- Demo ma’lumot hali haqiqiy bazada ishga tushirib ko‘rilmagan ([DEMO_TEST_REPORT.md](DEMO_TEST_REPORT.md)).
- Profil rasmi yuklash funksiyasi yo‘q: odamlar bosh harfli rangli avatar bilan ko‘rsatiladi.
- Buyurtma rasmlari — chizilgan illyustratsiya, haqiqiy surat emas.
- Demo faqat lokal Supabase’da ishlaydi; internetdagi namoyish uchun alohida yo‘l yo‘q.
- Lokal bazada avtomatik testlardan qolgan ma’lumot bo‘lsa, u admin ro‘yxatlarida demo yozuvlar bilan aralashib
  ko‘rinadi. Toza ko‘rinish uchun `npm run db:reset` (hamma lokal ma’lumotni o‘chiradi).
- `demo:seed` dan keyin `frontend/.env.local` da demo kirish yoqiq qoladi; shu kompyuterda qurilgan sayt tugmalarni
  ko‘rsatadi (faqat lokal Supabase bilan). `demo:clean` ularni olib tashlaydi.

## Hali qilinmagan / tekshirilmagan

- **Internetga chiqarilmagan.** Demo manzil yo‘q. Buning uchun sizning GitHub, Supabase, Render hisobingiz kerak
  ([DEPLOYMENT.md](DEPLOYMENT.md)).
- GitHub Actions hali bir marta ham ishga tushmagan (birinchi push’da ishlaydi).
- Haqiqiy SMTP orqali xat yuborish sinalmagan — faqat lokal test pochtasi.
- Google Apps Script orqali xat yuborish haqiqiy Supabase va Gmail’da sinalmagan (funksiya va skript mantig‘i
  soxta muhitda tekshirilgan). Kuniga 100 ta xat cheklovi bor; yuborilmasa foydalanuvchiga xato ko‘rinmaydi,
  u “qayta yuborish”ni bosadi.
- Haqiqiy telefonda sinalmagan. PWA va mobil ko‘rinish faqat Chromium (Pixel 7 emulyatsiyasi) da; iPhone/Safari
  va Firefox sinalmagan.
- Push xabarning qurilmaga yetib borishi sinalmagan.
- Yuklama/tezlik testi va maxsus imkoniyatlar (accessibility) auditi o‘tkazilmagan.
- Ekran o‘lchamlari ko‘rigi (320–1920) tugamagan: ommaviy, mijoz va tozalovchi sahifalari suratga olindi, admin
  sahifalarining bir qismi qoldi (xotira tugab, ko‘rik to‘xtadi). Suratlardan tanlab ko‘rildi.
- 320 px da topilgan kamchiliklar (narx hisoblagichi, ish jadvali, hududlar ro‘yxati, katta summalar, pastki menyu,
  grafik sanalari) kodda tuzatildi, lekin **brauzerda hali qayta tekshirilmagan**; brauzer testlari ham bu
  o‘zgarishdan keyin ishga tushirilmagan.
- Lokal bazada avtomatik testlardan qolgan ma’lumot bor, shuning uchun admin grafiklari haqiqiyga o‘xshamaydi.
- Docker image va `docker-compose` (VPS yo‘li) sinalmagan.
- Mustaqil xavfsizlik tekshiruvi (pentest) yo‘q — [SECURITY.md](SECURITY.md) dagi qolgan xavflarga qarang.

## Funksional cheklovlar

- Onlayn to‘lov yo‘q: naqd va faqat sinov kartasi. Payme/Click uchun tadbirkor hisobi kerak.
- SMS yo‘q. Email faqat kirish kodlari uchun; buyurtma xabarlari ilova ichida va push orqali.
- Yangi bildirishnoma kelganda ekran darhol yangilanadi (Supabase Realtime). Ulanish uzilsa, ro‘yxatlar 5–60 soniyada
  bir so‘rab yangilanadi; uzilish paytidagi voqealar qayta yuborilmaydi.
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
