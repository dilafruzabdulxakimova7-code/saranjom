"""Namuna (demo) ma'lumotlar: har bir rol uchun hisob va barcha holatdagi buyurtmalar.

    python -m scripts.seed            # bo'sh bazaga qo'shadi
    python -m scripts.seed --reset    # bazani tozalab, qaytadan yaratadi (faqat lokal!)

Parol: SEED_PASSWORD muhit o'zgaruvchisi (berilmasa — Saranjom-2026).
"""
import json
import os
import sys
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import PUBLISHED_DEMO_PASSWORD, settings  # noqa: E402
from pathlib import Path

from app import checklists, documents
from app.db import get_db, get_setting, init_db  # noqa: E402
from app.pricing import compute_quote, end_time  # noqa: E402
from app.security import hash_password, normalize_phone  # noqa: E402
from app.utils import bps_split, fmt_dt, now_local  # noqa: E402

USERS = [
    # email, ism, telefon, rol, til
    ("admin@saranjom.uz", "Administrator", "+998901000001", "admin", "uz"),
    ("malika@saranjom.uz", "Malika Karimova", "+998901000002", "customer", "uz"),
    ("aziz@saranjom.uz", "Aziz Rahimov", "+998901000003", "customer", "ru"),
    ("nodira@saranjom.uz", "Nodira Yusupova", "+998901000004", "cleaner", "uz"),
    ("gulnora@saranjom.uz", "Gulnora Saidova", "+998901000005", "cleaner", "ru"),
    ("dilnoza@saranjom.uz", "Dilnoza Karimova", "+998901000006", "cleaner", "uz"),   # ariza — tasdiq kutmoqda
]
CLEANERS = {
    "nodira@saranjom.uz": ("Besh yillik tajriba: kundalik va bosh tozalash, ta'mirdan keyingi ishlar.", 5, ["yunusobod", "mirzo-ulugbek", "chilonzor", "mirobod"], "approved", 1),
    "gulnora@saranjom.uz": ("Ofis va kvartiralarni toza, o'z vaqtida topshiraman.", 3, ["chilonzor", "olmazor", "yakkasaroy", "shayxontohur"], "approved", 1),
    "dilnoza@saranjom.uz": ("Yangi boshlovchiman, o'rganishga tayyorman.", 1, ["sergeli", "yashnobod"], "pending", 0),
}
COMMENTS = ["Juda toza qildi, rahmat!", "O'z vaqtida keldi, hammasi zo'r.", "Yaxshi, lekin balkonga e'tibor berish kerak edi.", "Tavsiya qilaman."]


IMAGES = Path(__file__).resolve().parents[2] / "frontend" / "img"      # demo suratlar: litsenziyali Pexels fotosuratlari (docs/IMAGE_CREDITS.md)


def seed(reset: bool = False) -> None:
    if reset:
        for ext in ("", "-wal", "-shm"):
            Path(str(settings.DB_PATH) + ext).unlink(missing_ok=True)
    init_db()
    password = os.getenv("SEED_PASSWORD") or PUBLISHED_DEMO_PASSWORD
    pw = hash_password(password)
    now = now_local()
    with get_db(immediate=True) as db:
        if db.execute("SELECT COUNT(*) FROM users").fetchone()[0]:
            return
        ids = {}
        for email, name, phone, role, lang in USERS:
            cur = db.execute("INSERT INTO users (full_name, email, phone, phone_norm, password_hash, role, lang, email_verified, is_demo) VALUES (?,?,?,?,?,?,?,1,1)",
                             (name, email, phone, normalize_phone(phone), pw, role, lang))
            ids[email] = cur.lastrowid
        area = {r["slug"]: r["id"] for r in db.execute("SELECT id, slug FROM areas")}
        for email, (bio, years, slugs, status, public) in CLEANERS.items():
            db.execute("INSERT INTO cleaner_profiles (user_id, bio, experience_years, status, show_publicly) VALUES (?,?,?,?,?)", (ids[email], bio, years, status, public))
            db.executemany("INSERT INTO cleaner_areas (user_id, area_id) VALUES (?, ?)", [(ids[email], area[s]) for s in slugs])
        addr = {}
        for email, label, slug, street, apt in (("malika@saranjom.uz", "Uy", "chilonzor", "Bunyodkor ko'chasi, 12-uy", "34"),
                                                ("malika@saranjom.uz", "Ish", "yunusobod", "Amir Temur shoh ko'chasi, 108", "5-qavat"),
                                                ("aziz@saranjom.uz", "Uy", "mirobod", "Shahrisabz ko'chasi, 7-uy", "12")):
            cur = db.execute("INSERT INTO addresses (user_id, label, area_id, street, apartment) VALUES (?,?,?,?,?)", (ids[email], label, area[slug], street, apt))
            addr.setdefault(email, []).append((cur.lastrowid, slug))
        svc = {r["slug"]: dict(r) for r in db.execute("SELECT * FROM services")}
        ext = {r["slug"]: dict(r) for r in db.execute("SELECT * FROM extras")}
        bps = get_setting(db, "commission")["bps"]

        def make(customer, a, service, rooms, baths, extra_slugs, start, status, cleaner=None, payment="cash", note=None):
            s = svc[service]
            area_row = db.execute("SELECT * FROM areas WHERE slug = ?", (a[1],)).fetchone()
            extras = [ext[x] for x in extra_slugs]
            q = compute_quote(s, rooms, baths, extras, area_row["surcharge"])
            commission, payout = bps_split(q["total"], bps)
            address = db.execute("SELECT * FROM addresses WHERE id = ?", (a[0],)).fetchone()
            scheduled = fmt_dt(start)
            paid = "paid" if (status == "completed" or payment == "test_card") else "unpaid"
            cur = db.execute(
                """INSERT INTO bookings (customer_id, cleaner_id, service_id, area_id, service_name_uz, service_name_ru, service_name_en, area_name_uz, area_name_ru, area_name_en,
                   addr_street, addr_apartment, rooms, bathrooms, extras, scheduled_at, ends_at, duration_min, price_total, price_breakdown,
                   commission_bps, commission, cleaner_payout, payment_method, payment_status, status, note, is_demo, completion_report, confirmed_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)""",
                (ids[customer], ids[cleaner] if cleaner else None, s["id"], area_row["id"], s["name_uz"], s["name_ru"], s["name_en"], area_row["name_uz"], area_row["name_ru"], area_row["name_en"],
                 address["street"], address["apartment"], rooms, baths,
                 json.dumps([{"slug": e["slug"], "name_uz": e["name_uz"], "name_ru": e["name_ru"], "name_en": e["name_en"], "price": e["price"]} for e in extras], ensure_ascii=False),
                 scheduled, end_time(scheduled, q["duration_min"]), q["duration_min"], q["total"], json.dumps(q["lines"]), bps, commission, payout,
                 payment, paid, status, note, "Hammasi bajarildi." if status == "completed" else None,
                 fmt_dt(start + timedelta(hours=4)) if status == "completed" else None))
            bid = cur.lastrowid
            checklists.create_for(db, bid, s["slug"], extra_slugs, done=status == "completed")
            if status == "in_progress":          # ish davom etmoqda: ro'yxatning yarmi belgilangan
                db.execute("UPDATE booking_tasks SET done_at = datetime('now') WHERE booking_id = ? AND sort < (SELECT COUNT(*) / 2 FROM booking_tasks WHERE booking_id = ?)", (bid, bid))
            if status in ("in_progress", "completed") and cleaner:
                for kind in ("before", "after") if status == "completed" else ("before",):
                    data = (IMAGES / f"process-{kind}-960.webp").read_bytes() if (IMAGES / f"process-{kind}-960.webp").exists() else None
                    if data:
                        db.execute("INSERT INTO booking_photos (booking_id, kind, filename, mime, size, uploader_id) VALUES (?, ?, ?, 'image/webp', ?, ?)",
                                   (bid, kind, documents.save(ids[cleaner], data, "image/webp"), len(data), ids[cleaner]))
            db.execute("INSERT INTO booking_events (booking_id, type) VALUES (?, 'created')", (bid,))
            if cleaner:
                db.execute("INSERT INTO booking_events (booking_id, type, actor_id) VALUES (?, 'accepted', ?)", (bid, ids[cleaner]))
            if status == "completed":
                db.execute("INSERT INTO booking_events (booking_id, type, actor_id) VALUES (?, 'completed', ?)", (bid, ids[cleaner]))
                db.execute("INSERT INTO payments (booking_id, provider, amount, status) VALUES (?, ?, ?, 'paid')", (bid, payment, q["total"]))
            return bid

        def day(offset, hour):
            return (now + timedelta(days=offset)).replace(hour=hour, minute=0)

        M, A = "malika@saranjom.uz", "aziz@saranjom.uz"
        N, G = "nodira@saranjom.uz", "gulnora@saranjom.uz"
        past = []
        # Yakunlangan buyurtmalar (hisobotlar va reytinglar uchun)
        for i, (cust, a, service, rooms, baths, ex, cl) in enumerate([
                (M, addr[M][0], "standard", 3, 1, [], N), (M, addr[M][0], "deep", 3, 2, ["windows", "oven"], N),
                (A, addr[A][0], "standard", 2, 1, ["fridge"], N), (M, addr[M][1], "office", 4, 2, [], G),
                (A, addr[A][0], "after-renovation", 3, 1, ["balcony"], G), (M, addr[M][0], "standard", 3, 1, ["ironing"], N)]):
            bid = make(cust, a, service, rooms, baths, ex, day(-(3 + i * 4), 10 + i % 4), "completed", cl)
            past.append((bid, cust, cl))
        for k, (bid, cust, cl) in enumerate(past[:5]):
            db.execute("INSERT INTO reviews (booking_id, customer_id, cleaner_id, rating, comment, publish_ok, is_featured) VALUES (?,?,?,?,?,?,?)",
                       (bid, ids[cust], ids[cl], 5 if k % 3 else 4, COMMENTS[k % len(COMMENTS)], 1, 1 if k < 3 else 0))
        # Yaqinlashayotgan va ochiq buyurtmalar
        up = make(M, addr[M][0], "deep", 2, 1, ["cabinets"], day(2, 11), "accepted", N, note="Domofon kodi: 4512")
        # hozir bajarilayotgan ish: tozalash ro'yxati yarmigacha belgilangan, "oldin" surati bor (demo uchun)
        make(M, addr[M][0], "standard", 3, 1, ["fridge"], now_local().replace(second=0, microsecond=0) - timedelta(minutes=45), "in_progress", N)
        make(A, addr[A][0], "standard", 3, 2, [], day(1, 14), "accepted", G)
        make(M, addr[M][1], "standard", 4, 2, ["windows"], day(3, 9), "pending")
        make(A, addr[A][0], "move-in-out", 2, 1, [], day(5, 10), "pending")
        make(M, addr[M][0], "standard", 3, 1, [], day(6, 15), "pending")
        cancelled = make(A, addr[A][0], "deep", 2, 1, [], day(-2, 12), "cancelled")
        db.execute("UPDATE bookings SET cancel_reason = 'Rejalar o''zgardi', cancelled_by = 'customer' WHERE id = ?", (cancelled,))
        for bid, mine, other, text in ((up, M, N, "Assalomu alaykum, ertaga soat 11:00 da kelaman."), (up, N, M, "Yaxshi, kutaman. Rahmat!")):
            sender = ids[mine]
            db.execute("INSERT INTO messages (booking_id, sender_id, body) VALUES (?, ?, ?)", (bid, sender, text))
        db.execute("INSERT INTO notifications (user_id, type, params, link) VALUES (?, 'booking_accepted', ?, ?)",
                   (ids[M], json.dumps({"number": up, "cleaner": "Nodira Yusupova"}), f"/#/customer/bookings/{up}"))
        db.execute("INSERT INTO notifications (user_id, type, params, link) VALUES (?, 'application_new', ?, '/#/admin/cleaners')",
                   (ids["admin@saranjom.uz"], json.dumps({"name": "Dilnoza Karimova"})))
        db.execute("INSERT INTO complaints (booking_id, author_id, against_id, reason) VALUES (?, ?, ?, ?)",
                   (past[2][0], ids[A], ids[N], "Oshxona shkaflarining ichi tozalanmagan edi, qayta tozalashni so'rayman."))
        db.execute("INSERT INTO contact_messages (name, contact, message) VALUES ('Sardor', '+998901234567', 'Korxona uchun oylik shartnoma bo''yicha narx qancha?')")
    shown = password if password == PUBLISHED_DEMO_PASSWORD else "SEED_PASSWORD qiymati"      # shaxsiy parol logga yozilmaydi
    print(f"Demo ma'lumotlar tayyor. Barcha hisoblar uchun parol: {shown}")


if __name__ == "__main__":
    seed("--reset" in sys.argv)
