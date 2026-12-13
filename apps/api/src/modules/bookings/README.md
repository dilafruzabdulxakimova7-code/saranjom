# bookings

Buyurtma yaratish, holatlar, tozalovchi qabul qilishi, admin tayinlashi. Poyga himoyasi shu yerda.

**Endpointlar:** /bookings (+ `/:id/confirm`), /cleaner/jobs (+ `/:id/checklist`), /admin/bookings

**Testlar:** `apps/api/test/*.int-spec.ts` → bookings (narx, idempotentlik, poyga, hayot sikli).
