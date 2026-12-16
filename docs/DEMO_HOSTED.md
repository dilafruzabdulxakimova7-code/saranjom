# Internetdagi demo (Render + Supabase)

Demo hisoblar internetdagi saytda ham ishlaydi, lekin parollari **GitHub'da emas**: ularni siz o'ylab topasiz va
faqat o'z kompyuteringizda yozasiz. Shu sababli begona odam demo admin bo'lib kira olmaydi.

Shart: internetdagi Supabase loyihasiga jadvallar tushgan bo'lsin (`npx supabase db push --remote`).

## Avtomatik yo'l: GitHub Actions (tavsiya etiladi)

Kompyuteringizda hech narsa yozmasdan, GitHub'ning o'zida bir tugma bilan ishlaydi.

1. GitHub repo -> **Settings -> Secrets and variables -> Actions -> New repository secret**. Quyidagi 7 ta nomni
   aynan shunday yozib, qiymatini kiriting:
   `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL` (session pooler),
   `DEMO_PASSWORD` (barcha demo hisoblar uchun bitta umumiy parol; qoidalari pastda).
2. **Actions -> Demo (internetdagi baza) -> Run workflow -> seed** ni bosing. Taxminan 3-6 daqiqada demo tayyor.
3. Demoni o'chirish uchun xuddi shu joyda **clean** ni tanlang.

Qiymatlar loglarda yashiriladi. Workflow faqat qo'lda ishga tushadi, push'da o'zi yurmaydi.

## Qo'lda yo'l (kompyuterdan)

## Yaratish

`D:\Projects\saramjon` papkasida PowerShell'da (qiymatlarni o'zingiznikiga almashtiring):

```powershell
$env:DEMO_HOSTED = 'yes'
$env:SUPABASE_URL = 'https://LOYIHA.supabase.co'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_...'
$env:SUPABASE_SECRET_KEY = Read-Host 'Secret key'
$env:DATABASE_URL = Read-Host 'Session pooler satri'
$env:DEMO_PASSWORD = 'o-zingiz-topgan-parol-1'
npm run demo:seed
```

Parol kamida 12 belgi, harf va raqam bo'lishi va `docs/DEMO_ACCOUNTS.md` dagi
ochiq parollardan biri bo'lmasligi kerak. Hamma hisob bitta parol bilan kiradi, faqat emaillari farq qiladi (xohlasangiz `DEMO_ADMIN_PASSWORD` kabi o'zgaruvchi bilan bitta rolga boshqa parol berish mumkin). Tugagach terminal oynasini yoping: o'zgaruvchilar u bilan birga yo'qoladi.

Skript faqat shu loyihaning o'zida ishlaydi: `DATABASE_URL` va `SUPABASE_URL` bir loyihaniki bo'lmasa, to'xtaydi.
Ma'lumot kompyuteringizdagi vaqtinchalik API orqali yoziladi, Render'ga tegilmaydi. Takroran ishga tushirsangiz,
yetishmayotganini to'ldiradi.

## Hisoblar

Emaillar [DEMO_ACCOUNTS.md](DEMO_ACCOUNTS.md) dagi bilan bir xil (admin.demo@, mijoz.demo@, tozalovchi.demo@ —
`example.com`), parol — yuqorida siz tanlaganlar. Saytda "... sifatida kirish" tugmalari **chiqmaydi**: email va
parolni qo'lda kiritasiz.

## O'chirish

Haqiqiy mijozlar kelishidan oldin demoni o'chiring (aks holda ro'yxatlarda aralashib ketadi):

```powershell
# yuqoridagi o'zgaruvchilarni (DEMO_HOSTED, SUPABASE_URL, SUPABASE_SECRET_KEY, DATABASE_URL va DEMO_PASSWORD) yozgach:
npm run demo:clean            # nima o'chishini ko'rsatadi
npm run demo:clean -- --yes   # o'chiradi
```

## Ehtiyot bo'ling

- Demo admin parolini hech kimga bermang: admin narxlarni va sozlamalarni o'zgartira oladi. Namoyish uchun
  odamlarga mijoz va tozalovchi hisobini bering.
- Demo buyurtmalar saytning ommaviy qismida (mijozlar fikri) ko'rinadi. Ular "(demo)" deb belgilangan.
