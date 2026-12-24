# Namoyish qo‘llanmasi (10 daqiqalik tur)

Faqat **lokal** muhitda, demo akkauntlar bilan. Parol hammasiga bir xil: `Saranjom-2026` (faqat `SEED_DEMO=1` bo‘lganda).

```powershell
cd backend
$env:DATA_DIR="$env:TEMP\\saranjom_demo"; $env:APP_ENV="development"; $env:SEED_DEMO="1"; $env:DEMO_MODE="1"
.venv\\Scripts\\python.exe -m uvicorn app.main:app --port 8000      # keyin http://localhost:8000
```

Kirish sahifasidagi “Sinov uchun tayyor hisoblar” tugmasi email va parol maydonlarini **to‘ldiradi** (o‘zi kirmaydi) — keyin “Kirish” bosiladi. Saytning o‘zida **Qo‘llanma** sahifasi bor (`/demo`): sayt qanday ishlashi, hamma demo hisoblar va sinash ssenariysi.

## Demo hisoblar (hammasi to‘qima)

| Email | Rol | Nimani ko‘rsatadi |
|---|---|---|
| `admin@saranjom.uz` | administrator | hamma bo‘lim: jonli xarita, hisob-kitob, shartnomalar, sozlamalar |
| `malika@saranjom.uz` | mijoz | tarix, hozir bajarilayotgan ish va jonli ro‘yxat |
| `jasur@saranjom.uz` | mijoz | yo‘lda kelayotgan tozalovchini xaritada kuzatish |
| `aziz@saranjom.uz` | mijoz | rus tilidagi kabinet, shikoyat |
| `elena@saranjom.uz` | mijoz | onlayn (sinov) to‘lov va qaytarish |
| `john@saranjom.uz` | mijoz | ingliz tilidagi kabinet |
| `sardor@saranjom.uz` | tozalovchi | yo‘lga chiqish: joylashuv ulashish va demo yurish |
| `nodira@saranjom.uz` | tozalovchi | ish jarayonida: ro‘yxat va suratlar |
| `gulnora@saranjom.uz` | tozalovchi | jadval, daromad, hisob-kitob |
| `marina@saranjom.uz` | tozalovchi | hamkorlik shartnomasini hali imzolamagan |
| `dilnoza@saranjom.uz` | tozalovchi | arizasi tasdiq kutmoqda |

Demo ma’lumot bo‘sh bazada yaratiladi. Eski demo bazada server yonganda yetishmayotgan hisoblar va yozuvlar **qo‘shiladi** (mavjud ma’lumot o‘chirilmaydi); production muhitida bunday qilinmaydi.

## Tur

| # | Nimani ko‘rsatish | Qayerda |
|---|---|---|
| 1 | **Bosh sahifa**: rasmlar, **narx kalkulyatori** (xona/hammom/tuman o‘zgarsa narx serverdan darhol), animatsiyali sonlar, oldin/keyin slayderi, FAQ | `/` |
| 2 | **Til va mavzu**: yuqoridagi `UZ/RU/EN` tanlovi, oy/quyosh tugmasi (light/dark) | hamma joyda |
| 3 | **Ro‘yxatdan o‘tish**: rol kartalari (tanlansa chap rasm o‘zgaradi), parol talablari jonli, kod bosqichi (email sozlangan bo‘lsa) | `/register` |
| 4 | **Mijoz** (`malika@saranjom.uz`): paneldagi **jonli ish** (progress halqasi, holat chizig‘i), boshlash yo‘riqnomasi, oylik xarajat | `/customer` |
| 5 | **Buyurtma ustasi**: xizmat rasmlari → xona/qo‘shimcha (narx yonida o‘zgaradi) → sana lentasi va vaqt tugmalari → tasdiqlash | `/order` |
| 6 | **Ikki oyna yonma-yon**: Chap — Malika (mijoz), o‘ng — `nodira@saranjom.uz` (tozalovchi). Nodira ish sahifasida bandlarni belgilaydi va surat yuklaydi — Malika sahifasi **o‘zi yangilanadi**, oldin/keyin slayderi paydo bo‘ladi | `/cleaner/jobs/…` va `/customer/bookings/…` |
| 7 | **Tozalovchi**: daraja kartasi (keyingi darajagacha nima yetishmaydi), **haftalik jadval**, **daromad** | `/cleaner`, `/cleaner/schedule`, `/cleaner/earnings` |
| 8 | **Admin** (`admin@saranjom.uz`): harakat talab qiladigan ishlar, so‘nggi voqealar, **Tahlil** (talab xaritasi, voronka, reyting), CSV hisobot | `/admin`, `/admin/analytics` |
| 9 | **Ctrl+K** (yoki `/`): sahifa, til, mavzu; adminda odam qidirish; raqam yozsangiz — shu buyurtmaga o‘tish | hamma joyda |
| 10 | **Passkey**: Profil → Xavfsizlik → “Bu qurilmani qo‘shish” (joriy parol bilan), keyin chiqib, **parolsiz** kirish. Haqiqiy barmoq izi/yuz/PIN so‘raladi (Windows Hello, telefon). HTTPS yoki `localhost` kerak | `/account?s=security`, `/login` |
| 11 | **PWA**: brauzer manzil satridagi “o‘rnatish” belgisi yoki Profil → Ilova; keyin internetni o‘chirib qayta ochib ko‘ring — “Internet yo‘q” ekrani | `/account?s=app` |
| 12 | **Batafsil panellar**: admin panelida istalgan ko‘rsatkichni (Daromad, Bajarilgan…), diagramma ustunini, “Tahlil”dagi issiqlik xaritasi katagini, voronka bosqichini, odam ismini, “To‘lovlar”dagi qatorni bosing — yon panel ochiladi (ichidan buyurtmaga o‘tib, “Orqaga” bilan qaytish mumkin; Esc yopadi). Tozalovchida daraja kartasi, daromad, reyting qatori; mijozda oylik ustun | `/admin`, `/admin/analytics`, `/admin/payments`, `/cleaner`, `/customer` |
| 13 | **Sozlamalar** (admin): chapda 10 kategoriya va qidiruv. “Buyurtma qoidalari”da bekor qilish foizini o‘zgartiring → “Saqlash”; “Kontent”da e’lonni yoqing — saytning yuqorisida hammaga chiqadi; “Umumiy”da texnik ishlar rejimini yoqsangiz yangi buyurtma 503 beradi; “Tizim va xavfsizlik”da tayyorlik tekshiruvi | `/admin/settings` |
| 14 | **Telefon va planshet**: brauzer oynasini 390 px ga toraytiring — suzuvchi pastki menyu; markaziy logotipni bossangiz **to‘liq ekranli bo‘limlar oynasi**; 768–1100 px da ikonkali yon panel (ustiga kelsa izoh) | hamma joyda |
| 15 | **Ilovani yuklab olish**: yuqoridagi “O‘rnatish” tugmasi yoki menyudagi “Ilovani yuklab olish” — qurilma maketlari, Android/iPhone/kompyuter uchun yo‘riqnoma | `/app` |
| 16 | **Chek**: tugallangan buyurtmada “Chek” → “Chop etish” (PDF’ga saqlash mumkin) | `/customer/bookings/…` |

| 17 | **Jonli xarita (3 rol):** 1-oynada `jasur@` faol buyurtmani ochadi, 2-oynada (maxfiy rejim) `sardor@` shu ishni ochib “Demo yurish”ni bosadi — mijoz xaritasida belgi harakatlanadi, masofa va taxminiy vaqt yangilanadi. 3-oynada admin “Xarita”da hamma buyurtma va tozalovchilarni ko‘radi | `/customer/bookings/…`, `/cleaner/jobs/…`, `/admin/map` |
| 18 | **Manzil nuqtasi:** manzil qo‘shishda xaritada bosib uyni belgilang yoki “Men turgan joy” | `/customer/addresses` |
| 19 | **To‘lov va hisob-kitob:** mijozda to‘lovlar va cheklar; tozalovchida qoldiq (kim kimga qarz); admin o‘tkazmani **qayd etadi** (tizim pul o‘tkazmaydi) | `/customer/payments`, `/cleaner/payouts`, `/admin/payouts` |
| 20 | **Shartnomalar:** buyurtma shartnomasi, dalolatnoma (ish tugagach), “Chop etish yoki PDF saqlash”; `marina@` hamkorlik shartnomasini qabul qiladi; admin rekvizitlarni Sozlamalarda o‘zgartiradi | `/customer/documents`, `/cleaner/documents`, `/admin/contracts` |

Demo joylashuv 3 daqiqadan keyin “signal yo‘q” bo‘lib ko‘rinadi (haqiqiy kuzatuvdagidek) — “Demo yurish” uni qayta jonlantiradi. Xarita fonidagi rasmlar internet talab qiladi; internetsiz sxematik to‘r ko‘rinadi.

Xavfsizlik savollari uchun: `docs/SECURITY_AUDIT.md`. Nima tayyor emasligi: `docs/KNOWN_ISSUES.md`.

## Jonli saytda demo hisoblar (qum maydoni)

Jonli saytda `DEMO_MODE=1` bo‘lsa, kirish oynasida tayyor demo hisoblar chiqadi (Mijoz / Tozalovchi / Administrator tablari). Hisobni bossangiz email va parol maydonlarga yoziladi, «Kirish»ni bossangiz kirib ketasiz. Hech qanday qo‘shimcha sozlama (parol, bloklashni ochish) kerak emas.

**Xavfsizlik:** demo parol ochiq (`Saranjom-2026`), shuning uchun demo hisoblar asosiy bazada emas, **alohida demo bazada** yashaydi. Demo bilan kirgan odam (administrator ham) faqat demo ma’lumotni ko‘radi va o‘zgartiradi; haqiqiy foydalanuvchilar, buyurtmalar va sozlamalar unga ko‘rinmaydi. Demo bazadan email yuborilmaydi, fayllar bulutga yuklanmaydi, test karta ishlaydi. Demo hisobning parolini o‘zgartirib yoki o‘chirib bo‘lmaydi.

Baza server yonganda toza holatda yaratiladi va hech kim ishlamayotgan paytda har `DEMO_RESET_HOURS` (standart 6) soatda yangilanadi: tasodifan buzilgan demo o‘zi tuzaladi. Yangilanganda eski demo sessiyalar yopiladi (qayta kirish kerak).

Haqiqiy mijozlar kelganda demo sayt bilan aralashmaydi, shuning uchun `DEMO_MODE=1` ni qoldirish xavfsiz. Faqat demo kerak bo‘lmasa `DEMO_MODE=0` qo‘ying.
