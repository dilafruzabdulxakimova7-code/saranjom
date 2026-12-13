# messaging

Buyurtma ichidagi chat. Qabul qilingandan yakunlanganidan 7 kun o‘tguncha ochiq. Tozalovchi faqat o‘zi qabul qilgandan
keyingi xabarlarni ko‘radi.

**Endpointlar:** GET/POST /bookings/:id/messages, POST /bookings/:id/messages/read, GET /conversations

**Testlar:** `apps/api/test/*.int-spec.ts` → bookings (takror xabar, yopiq chat, begona).
