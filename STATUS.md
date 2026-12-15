# SARANJOM — loyiha holati

Oxirgi yangilanish: 2026-12-15.

Email kodlari uchun Google Apps Script yo‘li qo‘shildi ([EMAIL_APPS_SCRIPT.md](docs/EMAIL_APPS_SCRIPT.md)).

## Ish tartibi

Foydalanuvchi master rejada har bir modul uchun alohida ruxsat so‘ralmasligini aytgan, shuning uchun
`engineering-workflow` / `brainstorming` dagi tasdiqlash bosqichlari o‘tkazib yuborilgan (qaror: foydalanuvchi).
Tashqi hisoblarga oid amallar (GitHub push, Supabase, Render) oldidan so‘raladi.

## SARANJOM 2.0 (`feature/saranjom-2`)

Bajarilgan: yangi dizayn va ommaviy sayt, uchta kabinet, 8 bosqichli buyurtma, xavfsizlik uchun kod ko‘rigi.
Tekshiruvlar o‘tdi ([TEST_REPORT.md](docs/TEST_REPORT.md)). Qolgani:
[IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) va [KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).

## 1.0 bosqichlari

| # | Bosqich | Holat | Dalil |
|---|---|---|---|
| 0 | Tadqiqot, arxitektura | bajarildi | docs/RESEARCH.md, docs/ARCHITECTURE.md |
| 1 | Asos, dizayn tizimi | bajarildi | frontend |
| 2 | Baza, auth | bajarildi | supabase/migrations, auth/rls testlari |
| 3–8 | Ommaviy sayt, mijoz, tozalovchi, admin, buyurtma, chat | bajarildi (lokal) | integratsiya va E2E testlar |
| 9 | To‘lov | qisman: naqd + sinov | haqiqiy provayder — tadbirkor hisobi kerak |
| 10 | PWA | qisman: Chromium’da | haqiqiy qurilma sinalmagan |
| 11 | Xavfsizlik, QA | bajarildi (o‘z tekshiruvi) | docs/SECURITY.md, docs/TEST_REPORT.md |
| 12 | GitHub, Supabase, hosting | **kutilmoqda: foydalanuvchi hisoblari** | docs/DEPLOYMENT.md |
| 13 | Yakuniy audit, demo | 12-bosqichdan keyin | — |

## Foydalanuvchidan kerak

1. GitHub’ga push (https://github.com/dilafruzabdulxakimova7-code/saranjom).
2. Supabase loyihasi, Frankfurt (kalitlar chatga emas, Render va `.env` ga).
3. Google Apps Script’ni joylash va Supabase’da Send Email hook’ni yoqish.
4. Render hisobi.

## Keyinroq

Haqiqiy to‘lov, SMS, server tomonda rasm tozalash, admin MFA, haqiqiy qurilmalarda sinov.
