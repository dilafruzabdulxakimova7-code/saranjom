# Namoyish qo‘llanmasi (10 daqiqalik tur)

Faqat **lokal** muhitda, demo akkauntlar bilan. Parol hammasiga bir xil: `Saranjom-2026` (faqat `SEED_DEMO=1` bo‘lganda).

```powershell
cd backend
$env:DATA_DIR="$env:TEMP\\saranjom_demo"; $env:APP_ENV="development"; $env:SEED_DEMO="1"; $env:DEMO_MODE="1"
.venv\\Scripts\\python.exe -m uvicorn app.main:app --port 8000      # keyin http://localhost:8000
```

Kirish sahifasidagi “Sinov uchun tayyor hisoblar” tugmalari bir bosishda kiritadi.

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
| 10 | **Passkey**: Profil → “Bu qurilmani qo‘shish” (joriy parol bilan), keyin chiqib, **parolsiz** kirish. Haqiqiy barmoq izi/yuz/PIN so‘raladi (Windows Hello, telefon). HTTPS yoki `localhost` kerak | `/account`, `/login` |
| 11 | **PWA**: brauzer manzil satridagi “o‘rnatish” belgisi yoki Profil → “Ilovani o‘rnatish”; keyin internetni o‘chirib qayta ochib ko‘ring — “Internet yo‘q” ekrani | `/account` |
| 12 | **Chek**: tugallangan buyurtmada “Chek” → “Chop etish” (PDF’ga saqlash mumkin) | `/customer/bookings/…` |

Xavfsizlik savollari uchun: `docs/SECURITY_AUDIT.md`. Nima tayyor emasligi: `docs/KNOWN_ISSUES.md`.
