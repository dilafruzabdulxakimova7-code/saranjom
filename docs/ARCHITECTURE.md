# Arxitektura

```
 Brauzer / PWA
   │  statik fayllar            Render Static Site  (apps/web, uxlamaydi)
   │
   ├── katalog, profil, o‘qilmaganlar soni ──► Supabase (publishable key + RLS, faqat o‘qish)
   ├── o‘z bildirishnomalari (jonli, wss) ───► Supabase Realtime (RLS), uzilsa polling
   ├── ro‘yxatdan o‘tish, login, email kodi ─► Supabase Auth ──► SMTP
   └── barcha o‘zgartirishlar ──────────────► API (apps/api, NestJS, Render)
                                                 ├── Postgres (session pooler)
                                                 └── Storage (secret key, private bucket)
```

## Asosiy qoidalar

1. **Yozadigan yagona joy — API.** Brauzerga hech bir jadvalga yozish huquqi berilmagan. Buyurtma, manzil va
   chatni brauzer bazadan o‘qiy ham olmaydi: kim nimani ko‘rishini faqat API hal qiladi. Manzil, mijoz, rasm va
   chat tozalovchiga faqat u ishni **qabul qilgandan** (`accepted_at`) keyin ochiladi.
2. **Rol bazadan o‘qiladi**, tokendan yoki foydalanuvchi yuborgan ma’lumotdan emas. Bloklash darhol ishlaydi.
3. **Narxni server hisoblaydi.** Mijoz ko‘rgan summa bilan farq qilsa, buyurtma qabul qilinmaydi.
4. **Har bir takrorlanadigan amal idempotent:** buyurtma, chat xabari, rasm, to‘lov webhook’i.

## Modullar

**`packages/shared`** — turlar, narx formulasi, buyurtma holatlari, zod sxemalari.

**`apps/api/src/modules`** — `profiles`, `addresses`, `catalog`, `bookings`, `cleaners`, `messaging`, `reviews`,
`complaints`, `notifications`, `payments`, `uploads`, `documents`, `dashboard`, `public`, `admin`, `contact`,
`health`.
Umumiy qism `common/`: token tekshirish, rollar, baza, xatolar, validatsiya, audit.

**`apps/web/src/features`** — `public`, `services`, `pricing`, `auth`, `booking`, `chat`, `messages`, `account`,
`favorites`, `payments`, `documents`, `notifications`, `security`, `cleaner`, `admin`, `pwa`. Sahifalar (`app/`) faqat shu modullarni ulaydi.

Master reja dagi “Users, Roles, Assignments, Analytics, Audit Logs” alohida modul qilinmadi: foydalanuvchi
boshqaruvi, analitika va audit `admin` ichida, tayinlash `bookings` ichida — ular bir xil ma’lumot bilan
ishlaydi va ajratish faqat aylanma bog‘liqlik qo‘shardi.

## Ma’lumotlar modeli

| Guruh | Jadvallar |
|---|---|
| Foydalanuvchi | `profiles` (auth.users bilan 1:1), `addresses`, `favorite_services` |
| Katalog | `services`, `service_extras`, `areas`, `system_settings` |
| Tozalovchi | `cleaner_applications`, `cleaner_profiles`, `cleaner_areas`, `cleaner_schedule`, `cleaner_services`, `cleaner_documents` |
| Buyurtma | `bookings`, `booking_events`, `booking_photos`, `messages`, `message_reads`, `reviews`, `complaints` |
| Pul | `payments`, `payment_events` |
| Boshqa | `notifications`, `push_subscriptions`, `contact_messages`, `audit_logs` |

Buyurtma narx tarkibi va manzilni **nusxa** qilib saqlaydi: keyin narx yoki manzil o‘zgarsa, eski buyurtma o‘zgarmaydi.

## Buyurtma holatlari

```
pending ──accept──► accepted ──start──► in_progress ──complete──► completed
   │  ▲               │  │
   │  └───release─────┘  │
   └──────cancel─────────┴──► cancelled      (admin in_progress ni ham bekor qila oladi)
```

## Bir vaqtda bosish (poyga) holatlari

| Holat | Himoya |
|---|---|
| Ikki tozalovchi bitta ishni oladi | Shartli `UPDATE ... WHERE status='pending'` — bittasi yutadi |
| Bitta tozalovchiga ustma-ust ikki ish | `EXCLUDE` cheklovi + tozalovchi bo‘yicha advisory lock (lock’siz deadlock bo‘lardi) |
| Buyurtma tugmasi ikki marta | `(customer_id, idempotency_key)` unique |
| Chat xabari qayta yuborildi | `(sender_id, client_message_id)` unique |
| Bir rasm qayta yuklandi | `(booking_id, kind, sha256)` unique |
| Webhook takrorlandi | `(provider, event_id)` primary key |

## Sayt nega statik?

Bepul tarifda server uxlaydi. Statik sayt uxlamaydi va Render CDN’dan darhol keladi. Shu sabab
`/booking/:id` o‘rniga `/account/booking/?id=…` ko‘rinishidagi manzillar ishlatiladi.

Eslatma: Next.js 16 Windows’da eksport qilganda ba’zi fayllarni ichma-ich papkaga yozadi;
`scripts/fix-export-paths.mjs` ularni to‘g‘rilaydi.
