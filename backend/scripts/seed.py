"""Namuna (demo) ma'lumotlar: har bir rol uchun hisob va barcha holatdagi buyurtmalar.

    python -m scripts.seed            # bo'sh bazaga to'liq demo; demo bazaga yetishmayotganlarini qo'shadi
    python -m scripts.seed --reset    # bazani tozalab, qaytadan yaratadi (faqat lokal!)

Mavjud yozuvlar o'chirilmaydi. Productionda faqat bo'sh baza to'ldiriladi.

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

from app import checklists, documents, geo
from app.db import get_db, get_setting, init_db  # noqa: E402
from app.pricing import compute_quote, end_time  # noqa: E402
from app.security import hash_password, normalize_phone  # noqa: E402
from app.routes.billing import ledger  # noqa: E402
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


def maker(db, ids: dict):
    """Buyurtma yaratuvchi: narx, ro'yxat, suratlar, hodisalar va to'lov yozuvlari bilan."""
    svc = {r["slug"]: dict(r) for r in db.execute("SELECT * FROM services")}
    ext = {r["slug"]: dict(r) for r in db.execute("SELECT * FROM extras")}
    bps = get_setting(db, "commission")["bps"]
    rules = get_setting(db, "booking")
    terms = json.dumps({"free_cancel_hours": rules["free_cancel_hours"], "late_refund_percent": rules["late_refund_percent"], "offer_version": get_setting(db, "contracts")["offer_version"]})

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
               commission_bps, commission, cleaner_payout, payment_method, payment_status, status, note, is_demo, completion_report, confirmed_at, addr_lat, addr_lng, terms)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,?)""",
            (ids[customer], ids[cleaner] if cleaner else None, s["id"], area_row["id"], s["name_uz"], s["name_ru"], s["name_en"], area_row["name_uz"], area_row["name_ru"], area_row["name_en"],
             address["street"], address["apartment"], rooms, baths,
             json.dumps([{"slug": e["slug"], "name_uz": e["name_uz"], "name_ru": e["name_ru"], "name_en": e["name_en"], "price": e["price"]} for e in extras], ensure_ascii=False),
             scheduled, end_time(scheduled, q["duration_min"]), q["duration_min"], q["total"], json.dumps(q["lines"]), bps, commission, payout,
             payment, paid, status, note, "Hammasi bajarildi." if status == "completed" else None,
             fmt_dt(start + timedelta(hours=4)) if status == "completed" else None, address["lat"], address["lng"], terms))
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
        if paid == "paid":
            db.execute("INSERT INTO payments (booking_id, provider, amount, status) VALUES (?, ?, ?, 'paid')", (bid, payment, q["total"]))
        return bid

    return make


# ---------------- Qo'shimcha namoyish to'plami: ko'proq hisob, tarix, xarita nuqtalari, to'lov va shartnoma yozuvlari ----------------
EXTRA_USERS = [
    ("jasur@saranjom.uz", "Jasur Toshmatov", "+998900000101", "customer", "uz"),
    ("elena@saranjom.uz", "Elena Petrova", "+998900000102", "customer", "ru"),
    ("john@saranjom.uz", "John Smith", "+998900000103", "customer", "en"),
    ("sardor@saranjom.uz", "Sardor Aliyev", "+998900000104", "cleaner", "uz"),
    ("marina@saranjom.uz", "Marina Kim", "+998900000105", "cleaner", "ru"),
]
EXTRA_CLEANERS = {
    "sardor@saranjom.uz": ("Ta'mirdan keyingi va bosh tozalash bo'yicha ustaman.", 6, ["chilonzor", "uchtepa", "yakkasaroy", "mirobod", "yunusobod"]),
    "marina@saranjom.uz": ("Аккуратная уборка квартир и офисов, вовремя.", 4, ["mirzo-ulugbek", "yunusobod", "yashnobod", "olmazor"]),
}
# (egasi, nomi, tuman, ko'cha, xonadon, markazdan siljish)
EXTRA_ADDRESSES = [
    ("jasur@saranjom.uz", "Uy", "chilonzor", "Qatortol ko'chasi, 21-uy", "18", (0.006, 0.004)),
    ("elena@saranjom.uz", "Uy", "mirzo-ulugbek", "Buyuk Ipak Yo'li, 45-uy", "7", (-0.004, 0.006)),
    ("john@saranjom.uz", "Uy", "yakkasaroy", "Shota Rustaveli ko'chasi, 30-uy", "22", (0.003, -0.005)),
]
DEMO_OFFSETS = {"Bunyodkor ko'chasi, 12-uy": ("chilonzor", -0.005, 0.007), "Amir Temur shoh ko'chasi, 108": ("yunusobod", 0.004, -0.006),
                "Shahrisabz ko'chasi, 7-uy": ("mirobod", 0.005, 0.003)}
LIVE_KEY = "demo-live"
LIVE_ROUTE = (0.022, 0.026)      # tozalovchi manzildan shuncha uzoqdan yo'lga chiqadi


def add_extras(db, password_hash: str, now) -> None:
    """Idempotent: bir marta qo'shiladi (belgisi — jasur@saranjom.uz)."""
    if db.execute("SELECT 1 FROM users WHERE email = ?", (EXTRA_USERS[0][0],)).fetchone():
        return
    ids = {r["email"]: r["id"] for r in db.execute("SELECT id, email FROM users")}
    for email, name, phone, role, lang in EXTRA_USERS:
        if email in ids:
            continue
        norm = normalize_phone(phone)
        if db.execute("SELECT 1 FROM users WHERE phone_norm = ?", (norm,)).fetchone():
            phone = norm = None
        ids[email] = db.execute("INSERT INTO users (full_name, email, phone, phone_norm, password_hash, role, lang, email_verified, is_demo) VALUES (?,?,?,?,?,?,?,1,1)",
                                (name, email, phone, norm, password_hash, role, lang)).lastrowid
    area = {r["slug"]: r["id"] for r in db.execute("SELECT id, slug FROM areas")}
    for email, (bio, years, slugs) in EXTRA_CLEANERS.items():
        db.execute("INSERT OR IGNORE INTO cleaner_profiles (user_id, bio, experience_years, status, show_publicly) VALUES (?,?,?,'approved',1)", (ids[email], bio, years))
        db.executemany("INSERT OR IGNORE INTO cleaner_areas (user_id, area_id) VALUES (?, ?)", [(ids[email], area[x]) for x in slugs if x in area])

    # Eski demo manzil va buyurtmalarga xarita nuqtasi
    for street, (slug, dlat, dlng) in DEMO_OFFSETS.items():
        lat, lng = geo.AREA_CENTERS[slug]
        db.execute("UPDATE addresses SET lat = ?, lng = ? WHERE street = ? AND lat IS NULL AND user_id IN (SELECT id FROM users WHERE is_demo = 1)", (lat + dlat, lng + dlng, street))
        db.execute("UPDATE bookings SET addr_lat = ?, addr_lng = ? WHERE addr_street = ? AND addr_lat IS NULL AND is_demo = 1", (lat + dlat, lng + dlng, street))

    addr = {}
    for email, label, slug, street, apt, (dlat, dlng) in EXTRA_ADDRESSES:
        lat, lng = geo.AREA_CENTERS[slug]
        cur = db.execute("INSERT INTO addresses (user_id, label, area_id, street, apartment, lat, lng) VALUES (?,?,?,?,?,?,?)", (ids[email], label, area[slug], street, apt, lat + dlat, lng + dlng))
        addr[email] = (cur.lastrowid, slug)
    for r in db.execute("SELECT a.id, a.area_id, ar.slug, u.email FROM addresses a JOIN areas ar ON ar.id = a.area_id JOIN users u ON u.id = a.user_id "
                        "WHERE u.email IN ('malika@saranjom.uz', 'aziz@saranjom.uz') ORDER BY a.id").fetchall():
        addr.setdefault(r["email"], (r["id"], r["slug"]))

    make = maker(db, ids)
    day = lambda offset, hour: (now + timedelta(days=offset)).replace(hour=hour, minute=0, second=0, microsecond=0)
    customers = [e for e in ("jasur@saranjom.uz", "elena@saranjom.uz", "john@saranjom.uz", "malika@saranjom.uz", "aziz@saranjom.uz") if e in addr]
    cleaners = [e for e in ("sardor@saranjom.uz", "marina@saranjom.uz", "nodira@saranjom.uz", "gulnora@saranjom.uz") if e in ids]
    services = ["standard", "deep", "standard", "after-renovation", "office", "standard", "deep", "move-in-out"]
    done = []
    for i in range(16):          # ikki oy davomida tarix: tahlil, reyting, hisob-kitob uchun
        cust, cl = customers[i % len(customers)], cleaners[i % len(cleaners)]
        bid = make(cust, addr[cust], services[i % len(services)], 2 + i % 3, 1 + i % 2, [["windows"], [], ["fridge"], ["oven"], []][i % 5],
                   day(-(2 + i * 3), 9 + i % 7), "completed", cl, "test_card" if i % 3 == 0 else "cash")
        done.append((bid, cust, cl))
    texts = ["Juda sifatli ish, rahmat!", "Всё чисто, спасибо.", "Great job, on time.", "Yaxshi, yana buyurtma beraman.", "Kechikmadi, hammasi joyida."]
    for k, (bid, cust, cl) in enumerate(done[:9]):
        db.execute("INSERT INTO reviews (booking_id, customer_id, cleaner_id, rating, comment, publish_ok, is_featured) VALUES (?,?,?,?,?,1,?)",
                   (bid, ids[cust], ids[cl], [5, 5, 4, 5, 3][k % 5], texts[k % len(texts)], 1 if k < 2 else 0))
    bid, cust, cl = done[9]
    db.execute("INSERT INTO complaints (booking_id, author_id, against_id, reason, status, resolution) VALUES (?, ?, ?, ?, 'resolved', ?)",
               (bid, ids[cust], ids[cl], "Deraza tokchalari artilmay qolgan edi.", "Tozalovchi ertasi kuni bepul qayta tozaladi."))

    make("elena@saranjom.uz", addr["elena@saranjom.uz"], "deep", 3, 1, ["windows"], day(1, 11), "accepted", "marina@saranjom.uz", "test_card")
    make("john@saranjom.uz", addr["john@saranjom.uz"], "standard", 2, 1, [], day(2, 15), "pending")
    make("jasur@saranjom.uz", addr["jasur@saranjom.uz"], "after-renovation", 3, 1, ["balcony"], day(4, 10), "pending")
    cancelled = make("elena@saranjom.uz", addr["elena@saranjom.uz"], "standard", 2, 1, [], day(-4, 16), "cancelled", payment="test_card")
    row = db.execute("SELECT price_total FROM bookings WHERE id = ?", (cancelled,)).fetchone()
    db.execute("UPDATE bookings SET cancel_reason = 'Планы изменились', cancelled_by = 'customer', payment_status = 'refunded' WHERE id = ?", (cancelled,))
    db.execute("INSERT INTO payments (booking_id, provider, amount, status) VALUES (?, 'test_card', ?, 'refunded')", (cancelled, row["price_total"]))

    admin = ids.get("admin@saranjom.uz")
    for cl in cleaners[:2]:          # hisob-kitobning bir qismi yopilgan: qoldiq va tarix ko'rinadi
        balance = ledger(db, ids[cl])["balance"]
        if balance:
            db.execute("INSERT INTO settlements (cleaner_id, amount, method, note, created_by) VALUES (?, ?, 'bank', ?, ?)",
                       (ids[cl], balance // 2 or balance, "Namuna o'tkazma", admin))
    version = get_setting(db, "contracts")["offer_version"]
    for cl in ("sardor@saranjom.uz", "nodira@saranjom.uz", "gulnora@saranjom.uz"):          # Marina imzolamagan: ikkala holat ham ko'rinsin
        if cl in ids:
            name = db.execute("SELECT full_name FROM users WHERE id = ?", (ids[cl],)).fetchone()[0]
            db.execute("INSERT OR IGNORE INTO agreements (user_id, kind, version, full_name) VALUES (?, 'cleaner_partner', ?, ?)", (ids[cl], version, name))
    rules = get_setting(db, "contracts")
    if not rules["company_inn"]:
        demo = {**rules, "company_name": "SARANJOM MChJ (namuna)", "company_inn": "000000000", "company_address": "Toshkent sh., Chilonzor tumani (namuna manzil)",
                "company_director": "Namuna F.I.Sh.", "company_bank": "Namuna bank, h/r 0000 0000 0000 0000 0000"}
        db.execute("INSERT INTO settings (key, value) VALUES ('contracts', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (json.dumps(demo, ensure_ascii=False),))
    db.execute("INSERT INTO contact_messages (name, contact, message) VALUES ('Dilshod', '+998900000199', 'Ofisimizni haftada ikki marta tozalash kerak, shartnoma tuzsak bo''ladimi?')")


def refresh_live(db, now) -> None:
    """Jonli kuzatuvni ko'rsatish uchun: Jasurning Sardor qabul qilgan buyurtmasi doim "hozirdan 50 daqiqa keyin" turadi."""
    ids = {r["email"]: r["id"] for r in db.execute("SELECT id, email FROM users WHERE is_demo = 1 AND is_active = 1 AND deleted_at IS NULL "
                                                   "AND email IN ('jasur@saranjom.uz', 'sardor@saranjom.uz')")}
    if len(ids) != 2:
        return
    address = db.execute("SELECT a.id, ar.slug FROM addresses a JOIN areas ar ON ar.id = a.area_id WHERE a.user_id = ? AND a.lat IS NOT NULL ORDER BY a.id", (ids["jasur@saranjom.uz"],)).fetchone()
    if not address:
        return
    start = now.replace(second=0, microsecond=0) + timedelta(minutes=50)
    row = db.execute("SELECT * FROM bookings WHERE idempotency_key = ? AND is_demo = 1", (LIVE_KEY,)).fetchone()
    if row and row["status"] != "accepted":          # oldingisi yakunlangan yoki bekor qilingan: yangisi ochiladi
        db.execute("UPDATE bookings SET idempotency_key = NULL WHERE id = ?", (row["id"],))
        row = None
    if row:
        bid = row["id"]
        db.execute("UPDATE bookings SET scheduled_at = ?, ends_at = ? WHERE id = ?", (fmt_dt(start), end_time(fmt_dt(start), row["duration_min"]), bid))
    else:
        bid = maker(db, ids)("jasur@saranjom.uz", (address["id"], address["slug"]), "standard", 3, 1, ["fridge"], start, "accepted", "sardor@saranjom.uz", "cash", "Kirish yo'lagi 2, 3-qavat")
        db.execute("UPDATE bookings SET idempotency_key = ? WHERE id = ?", (LIVE_KEY, bid))
        db.execute("INSERT INTO booking_events (booking_id, type, actor_id) VALUES (?, 'on_way', ?)", (bid, ids["sardor@saranjom.uz"]))
        db.execute("INSERT INTO messages (booking_id, sender_id, body) VALUES (?, ?, 'Yo''ldaman, 15 daqiqada yetib boraman.')", (bid, ids["sardor@saranjom.uz"]))
        db.execute("INSERT INTO notifications (user_id, type, params, link) VALUES (?, 'cleaner_on_way', ?, ?)",
                   (ids["jasur@saranjom.uz"], json.dumps({"number": bid, "cleaner": "Sardor Aliyev"}), f"/#/customer/bookings/{bid}"))
    b = db.execute("SELECT addr_lat, addr_lng FROM bookings WHERE id = ?", (bid,)).fetchone()
    lat, lng = b["addr_lat"] + LIVE_ROUTE[0], b["addr_lng"] + LIVE_ROUTE[1]
    point = (b["addr_lat"] + LIVE_ROUTE[0] * 0.6, b["addr_lng"] + LIVE_ROUTE[1] * 0.6)
    db.execute("""INSERT INTO booking_locations (booking_id, cleaner_id, lat, lng, accuracy, source, start_lat, start_lng) VALUES (?, ?, ?, ?, 20, 'demo', ?, ?)
                  ON CONFLICT(booking_id) DO UPDATE SET lat = excluded.lat, lng = excluded.lng, source = 'demo', start_lat = excluded.start_lat,
                  start_lng = excluded.start_lng, cleaner_id = excluded.cleaner_id, updated_at = datetime('now')""",
               (bid, ids["sardor@saranjom.uz"], *point, lat, lng))


def seed(reset: bool = False, password: str | None = None) -> None:
    if reset:
        for ext in ("", "-wal", "-shm"):
            Path(str(settings.DB_PATH) + ext).unlink(missing_ok=True)
    init_db()
    password = password or os.getenv("SEED_PASSWORD") or PUBLISHED_DEMO_PASSWORD
    pw = hash_password(password)
    now = now_local()
    with get_db(immediate=True) as db:
        if db.execute("SELECT COUNT(*) FROM users").fetchone()[0]:
            # Mavjud bazaga faqat lokalda va faqat u demo baza bo'lsa qo'shiladi (haqiqiy bazaga hech qachon)
            if settings.ENV != "production" and db.execute("SELECT 1 FROM users WHERE email = 'admin@saranjom.uz' AND is_demo = 1").fetchone():
                add_extras(db, pw, now)
                refresh_live(db, now)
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
        make = maker(db, ids)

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
        add_extras(db, pw, now)
        refresh_live(db, now)
    shown = password if password == PUBLISHED_DEMO_PASSWORD else "SEED_PASSWORD qiymati"      # shaxsiy parol logga yozilmaydi
    print(f"Demo ma'lumotlar tayyor. Barcha hisoblar uchun parol: {shown}")


if __name__ == "__main__":
    seed("--reset" in sys.argv)
