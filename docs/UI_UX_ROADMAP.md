# UI/UX yo‘l xaritasi

Qo‘llangan skill’lar: `design-systems` (3 qatlamli token), `visual-hierarchy` (suyuq tipografika, 4 px setka),
`interaction-design` (davomiylik, skeleton, 44 px nishon), `mobile-native` (safe-area, `dvh`, hover faqat
sichqonchada), `emil-design-eng` (kuchli ease-out, `:active` 0.97, `scale(0)` yo‘q).

## Ranglar

| Token | Qiymat | Ishlatilishi |
|---|---|---|
| emerald | `#073E37` | asosiy bloklar, sarlavha, asosiy tugma |
| forest | `#0B5145` | hover, ikkinchi qatlam |
| mint | `#DDF3E9` | yumshoq fon, belgilar |
| warm white | `#FAF9F5` | sahifa foni |
| gold | `#D9B75D` | aksent va to‘q fondagi tugma. **Ochiq fonda matn rangi emas** (kontrast 1.9) |
| ink | `#142D28` | matn |
| muted | `#5A6B65` | ikkinchi matn. Talabdagi `#71817B` kontrasti 3.9 — WCAG AA (4.5) dan past, shuning uchun u faqat katta matn va chiziqlarda |

## Tipografika va shakl

Manrope (o‘zbek apostroflari bor). Sarlavhalar `clamp()` bilan 2.25–4.25 rem, zich harf oralig‘i.
Radius: 12 / 20 / 28 px. Uch xil soya. Animatsiya 120–300 ms, `cubic-bezier(0.23,1,0.32,1)`,
`prefers-reduced-motion` da harakat o‘chadi.

## Kompozitsiyalar

| Sahifa | Kompozitsiya |
|---|---|
| Bosh | asimmetrik editorial hero + katta foto va suzuvchi kartalar → hero ustiga chiqqan tezkor buyurtma → bento xizmatlar → rasm+matn “nega biz” → bog‘langan qadamlar → tozalovchilar → oldin/keyin → fikrlar → FAQ (ikki ustun) → yakuniy CTA |
| Xizmatlar | filtr + yirik fotokartalar; tafsilotda foto banner, nima kiradi, yopishqoq narx paneli |
| Narxlar | kalkulyator yonida narx kartalari, hududlar chip guruhlari |
| Qanday ishlaydi | vertikal timeline rasm bilan almashib |
| Auth | chapda forma, o‘ngda foto va ishonch nuqtalari |
| Kabinetlar | desktop: yon panel; mobil: pastki navigatsiya + “Yana” varag‘i; footer yo‘q |

## Komponentlar

Button, Card, Badge, StatTile, Table (mobil’da kartaga aylanadi), Tabs, FilterChips, Search, Pagination,
Breadcrumbs, Toast, ConfirmDialog, Timeline, Stepper, Avatar, Photo (AVIF/WebP, xira placeholder, zaxira),
Charts (`dataviz` skill bo‘yicha).
