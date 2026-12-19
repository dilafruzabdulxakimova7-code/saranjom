# Namoyish qo‘llanmasi (10 daqiqalik tur)

Faqat **lokal** muhitda, demo akkauntlar bilan. Parol hammasiga bir xil: `Saranjom-2026` (faqat `SEED_DEMO=1` bo‘lganda).

```powershell
cd backend
$env:DATA_DIR="$env:TEMP\\saranjom_demo"; $env:APP_ENV="development"; $env:SEED_DEMO="1"; $env:DEMO_MODE="1"
.venv\\Scripts\\python.exe -m uvicorn app.main:app --port 8000      # keyin http://localhost:8000
```

Kirish sahifasidagi “Sinov uchun tayyor hisoblar” tugmasi email va parol maydonlarini **to‘ldiradi** (o‘zi kirmaydi) — keyin “Kirish” bosiladi.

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

Xavfsizlik savollari uchun: `docs/SECURITY_AUDIT.md`. Nima tayyor emasligi: `docs/KNOWN_ISSUES.md`.
