# Rasmlar manbasi va litsenziya

Saytdagi barcha fotosuratlar [Pexels](https://www.pexels.com/license/) litsenziyasi asosida olingan: bepul, tijoriy foydalanishga ruxsat bor, muallifni ko‘rsatish shart emas. Suratlardagi odamlar **model** (SARANJOM xodimlari emas); saytda ular illyustratsiya sifatida ishlatiladi va hech bir ism, reyting yoki raqamga bog‘lanmaydi. Bosh sahifadagi “oldin/keyin” suratlari **namunaviy** — sahifada shunday yozilgan.

Fayllar `frontend/img/` papkasida: har biri 480/960/1600 px kenglikda, AVIF va WebP formatida (`<picture>` orqali, `frontend/js/ui.js` → `photo()`). Jami ≈ 3 MB; sahifa faqat kerakli o‘lchamni yuklaydi, ko‘rinmaydigan rasmlar `loading="lazy"`.

| Fayl | Tasvir | Manba |
|---|---|---|
| `hero-team` | Yorug‘ oshxonani tozalayotgan ikki xodim | https://www.pexels.com/photo/6197117/ |
| `hero-detail` | Sariq qo‘lqopda ko‘zguni yuvish | https://www.pexels.com/photo/4239146/ |
| `team` | Jamoa mehmonxonani tozalamoqda | https://www.pexels.com/photo/6195278/ |
| `preparing` | Xodim tozalash uchun tayyorgarlik ko‘rmoqda | https://www.pexels.com/photo/6195111/ |
| `service-standard` | Stol ustini mayin mato bilan artish | https://www.pexels.com/photo/4239040/ |
| `service-deep` | Ko‘pikli shimgich bilan chuqur yuvish | https://www.pexels.com/photo/4239112/ |
| `service-renovation` | Kuchli changyutgich bilan xodim | https://www.pexels.com/photo/6196223/ |
| `service-move` | Yaltiragan bo‘sh oshxona | https://www.pexels.com/photo/6523269/ |
| `service-office` | Ish stolini artib dezinfeksiya qilish | https://www.pexels.com/photo/4099467/ |
| `service-other` | Gilamni changyutgich bilan tozalash | https://www.pexels.com/photo/9462139/ |
| `process-before` | Yuvinish joyiga vosita sepilmoqda | https://www.pexels.com/photo/4239130/ |
| `process-after` | Tartibga keltirilgan yuvinish joyi | https://www.pexels.com/photo/4239013/ |
| `home-bright` | Toza va yorug‘ mehmonxona | https://www.pexels.com/photo/30355548/ |
| `home-sofa` | Oq divan va yashil o‘simliklar | https://www.pexels.com/photo/7561276/ |
| `home-window` | Derazadan yorug‘lik tushayotgan tartibli xona | https://www.pexels.com/photo/6914713/ |
| `window-clean` | Oynani artayotgan odam | https://www.pexels.com/photo/713297/ |

`shot-wide.jpg` va `shot-narrow.jpg` — ilovaning o‘z skrinshotlari (o‘rnatish oynasi uchun). Demo ma’lumotdagi “oldin/keyin” suratlari `process-before`/`process-after` fayllaridan olinadi (faqat lokal demo, `SEED_DEMO=1`).

**Ishlatilmagan, lekin ishonchsiz manba:** boshqa saytlardan olingan yoki litsenziyasi noma’lum rasm saytga qo‘yilmagan.
