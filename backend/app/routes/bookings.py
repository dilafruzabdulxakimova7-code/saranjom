"""Buyurtmalar: yaratish, holatlar, bekor qilish, sharh, shikoyat. Tozalovchi amallari ham shu yerda."""
import json
import sqlite3
from datetime import timedelta

from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.routing import Route

from .. import checklists, geo
from ..db import get_db, get_setting, one, rows
from ..i18n import tr
from ..pricing import START_EARLY_MINUTES, check_schedule, end_time, next_status
from ..schemas import AssignIn, BookingIn, ComplaintIn, CompleteIn, ReasonIn, ReviewIn
from ..security import booking_limiter, require
from ..utils import FMT, add_event, audit, bps_split, fmt_dt, now_local, notify, notify_admins, ok, parse_body, parse_dt, path_int, q_int
from .public import quote_for

SCHEDULE_ERRORS = {
    "bad_slot": "Vaqt 30 daqiqalik qadam bilan tanlanadi (masalan 10:00, 10:30)",
    "too_soon": "Buyurtma kamida {n} soat oldin berilishi kerak",
    "too_far": "Buyurtmani ko'pi bilan {n} kun oldin berish mumkin",
    "outside_hours": "Ish vaqti: {a}:00 dan {b}:00 gacha (oxirgi boshlanish — {c}:00)",
}


def _loads(b: dict) -> dict:
    b["extras"] = json.loads(b["extras"] or "[]")
    b["price_breakdown"] = json.loads(b["price_breakdown"] or "[]")
    return b


def cleaner_approved(db, user_id: int) -> bool:
    r = db.execute("SELECT status FROM cleaner_profiles WHERE user_id = ?", (user_id,)).fetchone()
    return bool(r and r["status"] == "approved")


def current_terms(db) -> dict:
    rules = get_setting(db, "booking")
    return {"free_cancel_hours": rules["free_cancel_hours"], "late_refund_percent": rules["late_refund_percent"]}


def terms_of(db, b: dict) -> dict:
    """Buyurtma berilgan paytdagi shartlar (shartnomada muzlatilgan); eski buyurtmalarda — hozirgi sozlama."""
    try:
        stored = json.loads(b["terms"] or "")
        return {k: stored[k] for k in ("free_cancel_hours", "late_refund_percent")}
    except (ValueError, KeyError, TypeError):
        return current_terms(db)


def partner_signed(db, user_id: int) -> bool:
    version = get_setting(db, "contracts")["offer_version"]
    return bool(db.execute("SELECT 1 FROM agreements WHERE user_id = ? AND kind = 'cleaner_partner' AND version = ?", (user_id, version)).fetchone())


def require_partner_signature(db, user_id: int) -> None:
    if get_setting(db, "contracts")["require_partner_agreement"] and not partner_signed(db, user_id):
        raise HTTPException(409, tr("Avval hamkorlik shartnomasini qabul qiling"))


def booking_location(db, b: dict, exact_allowed: bool) -> dict:
    """Buyurtma joyi: mijoz xaritada belgilagan nuqta, bo'lmasa (yoki ko'rsatish mumkin bo'lmasa) tuman markazi."""
    if exact_allowed and b["addr_lat"] is not None:
        return {"lat": b["addr_lat"], "lng": b["addr_lng"], "exact": True}
    area = db.execute("SELECT slug, lat, lng FROM areas WHERE id = ?", (b["area_id"],)).fetchone()
    lat, lng = geo.area_center(area["slug"], area["lat"], area["lng"]) if area else geo.CITY_CENTER
    return {"lat": lat, "lng": lng, "exact": False}


def forget_location(db, booking_id: int) -> None:
    """Ish tugagach, bekor bo'lgach yoki tozalovchi almashgach joylashuv saqlab qolinmaydi."""
    db.execute("DELETE FROM booking_locations WHERE booking_id = ?", (booking_id,))


def booking_view(db, b: dict, viewer: dict) -> dict:
    """Kim nimani ko'rishi shu yerda hal qilinadi: manzil va aloqa ma'lumotlari faqat mijoz, biriktirilgan tozalovchi va adminga."""
    b = _loads(dict(b))
    role = "admin" if viewer["role"] == "admin" else ("customer" if b["customer_id"] == viewer["id"] else
                                                      ("cleaner" if b["cleaner_id"] == viewer["id"] else "offer"))
    out = {k: b[k] for k in ("id", "status", "service_id", "service_name_uz", "service_name_ru", "service_name_en", "area_id", "area_name_uz", "area_name_ru", "area_name_en",
                             "rooms", "bathrooms", "extras", "scheduled_at", "ends_at", "duration_min", "payment_method", "payment_status",
                             "created_at", "confirmed_at", "cancel_reason", "cancelled_by", "is_demo")}
    out["role"] = role
    closed = b["status"] == "cancelled" and role != "admin"      # bekor bo'lgach aloqa ma'lumoti endi kerak emas
    # Aniq nuqta manzil bilan bir xil huquqda ko'rinadi: taklif va bekor qilingan ishda tozalovchiga faqat tuman markazi
    out["location"] = booking_location(db, b, exact_allowed=role != "offer" and not (closed and role == "cleaner"))
    if role == "offer":
        out["price"] = b["cleaner_payout"]          # tozalovchiga o'z ulushi ko'rsatiladi
        return out
    out["price_total"] = b["price_total"]
    out["price_breakdown"] = b["price_breakdown"]
    out["note"] = b["note"]
    out["terms"] = terms_of(db, b)
    out["completion_report"] = b["completion_report"]
    if not (closed and role == "cleaner"):
        out["address"] = {"street": b["addr_street"], "apartment": b["addr_apartment"], "notes": b["addr_notes"]}
    else:
        out["note"] = None
    if role in ("customer", "admin"):
        out["customer_id"] = b["customer_id"]
        c = one(db.execute("SELECT full_name, phone FROM users WHERE id = ?", (b["customer_id"],)))
        if role == "admin":
            out["customer"] = c
        if b["cleaner_id"]:
            cl = one(db.execute("SELECT id, full_name, phone FROM users WHERE id = ?", (b["cleaner_id"],)))
            rt = one(db.execute("SELECT ROUND(AVG(rating), 1) AS avg, COUNT(*) AS n FROM reviews WHERE cleaner_id = ? AND is_hidden = 0", (b["cleaner_id"],)))
            out["cleaner"] = {"id": cl["id"], "full_name": cl["full_name"], "phone": None if closed else cl["phone"], "rating": rt["avg"], "rating_count": rt["n"]}
    if role in ("cleaner", "admin"):
        out["cleaner_id"] = b["cleaner_id"]
        out["cleaner_payout"] = b["cleaner_payout"]
        if role == "cleaner":
            out["customer"] = one(db.execute("SELECT full_name, phone FROM users WHERE id = ?", (b["customer_id"],)))
            if closed:
                out["customer"]["phone"] = None
            del out["price_total"], out["price_breakdown"]
    if role == "admin":
        out["commission"] = b["commission"]
        out["commission_bps"] = b["commission_bps"]
    out["tasks"] = checklists.tasks_for(db, b["id"])
    out["progress"] = checklists.progress(out["tasks"])
    out["photos"] = [{"id": r["id"], "kind": r["kind"], "created_at": r["created_at"]} for r in db.execute("SELECT id, kind, created_at FROM booking_photos WHERE booking_id = ? ORDER BY id", (b["id"],))]
    r = one(db.execute("SELECT rating, comment, is_hidden FROM reviews WHERE booking_id = ?", (b["id"],)))
    out["review"] = r if r and (role != "cleaner" or not r["is_hidden"]) else None
    out["events"] = rows(db.execute("SELECT type, note, created_at FROM booking_events WHERE booking_id = ? ORDER BY id", (b["id"],)))
    out["complaint"] = one(db.execute("SELECT id, status, resolution FROM complaints WHERE booking_id = ? AND author_id = ? ORDER BY id DESC LIMIT 1",
                                      (b["id"], viewer["id"])))
    return out


def get_visible(db, booking_id: int, user: dict) -> dict:
    """Bron topiladi va foydalanuvchi uni ko'ra olishi tekshiriladi. Ko'rolmasa — 404 (mavjudligi sezdirilmaydi)."""
    b = one(db.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)))
    if b:
        if user["role"] == "admin" or b["customer_id"] == user["id"] or b["cleaner_id"] == user["id"]:
            return b
        if user["role"] == "cleaner" and b["status"] == "pending" and cleaner_approved(db, user["id"]) and \
                db.execute("SELECT 1 FROM cleaner_areas WHERE user_id = ? AND area_id = ?", (user["id"], b["area_id"])).fetchone():
            return b
    raise HTTPException(404, tr("Buyurtma topilmadi"))


def _refund(db, b: dict, percent: int) -> int:
    """Onlayn (sinov karta) to'langan buyurtma bekor bo'lsa — qaytarish. Naqd to'lovda qaytariladigan narsa yo'q."""
    if b["payment_status"] != "paid" or b["payment_method"] != "test_card":
        return 0
    amount = b["price_total"] * percent // 100
    db.execute("INSERT INTO payments (booking_id, provider, amount, status) VALUES (?, 'test_card', ?, 'refunded')", (b["id"], amount))
    db.execute("UPDATE bookings SET payment_status = 'refunded' WHERE id = ?", (b["id"],))
    return amount


# ---------------- Mijoz ----------------
@require("customer")
async def create_booking(request: Request):
    user = request.state.user
    if not booking_limiter.hit(f"u{user['id']}"):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    data = await parse_body(request, BookingIn)
    from ..config import settings
    if data.payment_method == "test_card" and not settings.PAYMENT_TEST_MODE:
        raise HTTPException(400, tr("Onlayn to'lov hozircha ulanmagan. Naqd to'lovni tanlang"))
    with get_db(immediate=True) as db:
        if data.idempotency_key:
            dup = one(db.execute("SELECT * FROM bookings WHERE customer_id = ? AND idempotency_key = ?", (user["id"], data.idempotency_key)))
            if dup:
                return ok({"booking": booking_view(db, dup, user), "duplicate": True})
        addr = one(db.execute("SELECT * FROM addresses WHERE id = ? AND user_id = ?", (data.address_id, user["id"])))
        if not addr:
            raise HTTPException(422, tr("Manzil topilmadi"))
        quote, service, area, extras = quote_for(db, data.service_id, addr["area_id"], data.rooms, data.bathrooms, data.extras)
        if data.expected_total is not None and data.expected_total != quote["total"]:
            raise HTTPException(409, tr("Narx o'zgargan. Yangi narx: {n} so'm. Sahifani yangilang", n=quote["total"]))
        try:
            start = parse_dt(f"{data.date} {data.time}")
        except ValueError:
            raise HTTPException(422, tr("Sana yoki vaqt noto'g'ri"))
        rules = get_setting(db, "booking")
        general = get_setting(db, "general")
        if general["maintenance"]:
            raise HTTPException(503, tr("Texnik ishlar olib borilmoqda. Buyurtma berish vaqtincha yopiq"))
        if quote["total"] < rules["min_order_total"]:
            raise HTTPException(422, tr("Eng kam buyurtma summasi: {n} so'm", n=f"{rules['min_order_total']:,}".replace(",", " ")))
        problem = check_schedule(start, rules)
        if problem:
            raise HTTPException(422, tr(SCHEDULE_ERRORS[problem], n=rules["min_lead_hours"] if problem == "too_soon" else rules["max_days_ahead"],
                                        a=rules["work_start"], b=rules["work_end"], c=rules["work_end"] - 1))
        open_count = db.execute("SELECT COUNT(*) FROM bookings WHERE customer_id = ? AND status IN ('pending', 'accepted', 'in_progress')", (user["id"],)).fetchone()[0]
        if open_count >= rules["max_active_bookings"]:
            raise HTTPException(409, tr("Faol buyurtmalar soni chegaraga yetdi ({n} ta)", n=rules["max_active_bookings"]))
        bps = get_setting(db, "commission")["bps"]
        commission, payout = bps_split(quote["total"], bps)
        scheduled = fmt_dt(start)
        ends = end_time(scheduled, quote["duration_min"])
        extras_snapshot = [{"slug": e["slug"], "name_uz": e["name_uz"], "name_ru": e["name_ru"], "name_en": e["name_en"], "price": e["price"]} for e in extras]
        try:
            cur = db.execute(
                """INSERT INTO bookings (customer_id, service_id, area_id, service_name_uz, service_name_ru, service_name_en, area_name_uz, area_name_ru, area_name_en,
                   addr_street, addr_apartment, addr_notes, rooms, bathrooms, extras, scheduled_at, ends_at, duration_min, price_total,
                   price_breakdown, commission_bps, commission, cleaner_payout, payment_method, payment_status, note, idempotency_key, is_demo, addr_lat, addr_lng, terms)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (user["id"], service["id"], area["id"], service["name_uz"], service["name_ru"], service["name_en"], area["name_uz"], area["name_ru"], area["name_en"],
                 addr["street"], addr["apartment"], addr["notes"], data.rooms, data.bathrooms, json.dumps(extras_snapshot, ensure_ascii=False),
                 scheduled, ends, quote["duration_min"], quote["total"], json.dumps(quote["lines"]), bps, commission, payout,
                 data.payment_method, "paid" if data.payment_method == "test_card" else "unpaid", data.note, data.idempotency_key, user["is_demo"], addr["lat"], addr["lng"],
                 json.dumps({**current_terms(db), "offer_version": get_setting(db, "contracts")["offer_version"]})))
        except sqlite3.IntegrityError:
            raise HTTPException(409, tr("Bu buyurtma allaqachon yuborilgan"))
        bid = cur.lastrowid
        checklists.create_for(db, bid, service["slug"], [e["slug"] for e in extras])
        if data.payment_method == "test_card":
            db.execute("INSERT INTO payments (booking_id, provider, amount, status) VALUES (?, 'test_card', ?, 'paid')", (bid, quote["total"]))
        add_event(db, bid, "created", user["id"])
        # Hududdagi tasdiqlangan va band bo'lmagan tozalovchilarga taklif haqida xabar
        for r in db.execute("""SELECT u.id FROM cleaner_areas ca JOIN cleaner_profiles cp ON cp.user_id = ca.user_id
                               JOIN users u ON u.id = ca.user_id
                               WHERE ca.area_id = ? AND cp.status = 'approved' AND cp.is_available = 1 AND u.role = 'cleaner' AND u.is_active = 1""", (area["id"],)).fetchall():
            notify(db, r["id"], "offer_new", "/#/cleaner/offers", number=bid, service_uz=service["name_uz"], service_ru=service["name_ru"], service_en=service["name_en"], when=scheduled)
        b = one(db.execute("SELECT * FROM bookings WHERE id = ?", (bid,)))
        return ok({"booking": booking_view(db, b, user)}, 201)


@require()
async def list_bookings(request: Request):
    user = request.state.user
    group = request.query_params.get("group", "all")
    limit = q_int(request, "limit", 50, 1, 100)
    where, params = [], []
    if user["role"] == "customer":
        where.append("customer_id = ?"); params.append(user["id"])
    elif user["role"] == "cleaner":
        where.append("cleaner_id = ?"); params.append(user["id"])
    else:
        st = request.query_params.get("status")
        if st:
            where.append("status = ?"); params.append(st)
        if request.query_params.get("q"):
            q = request.query_params["q"].strip()[:40]
            if q.isdigit():
                where.append("id = ?"); params.append(int(q))
    if group == "active":
        where.append("status IN ('pending', 'accepted', 'in_progress')")
    elif group == "past":
        where.append("status IN ('completed', 'cancelled')")
    sql = "SELECT * FROM bookings" + (" WHERE " + " AND ".join(where) if where else "")
    order = " ORDER BY scheduled_at ASC, id ASC" if group == "active" else " ORDER BY scheduled_at DESC, id DESC"
    with get_db() as db:
        items = [booking_view(db, b, user) for b in rows(db.execute(sql + order + " LIMIT ?", (*params, limit)))]
    return ok({"items": items})


@require()
async def get_booking(request: Request):
    user = request.state.user
    with get_db() as db:
        b = get_visible(db, path_int(request), user)
        return ok({"booking": booking_view(db, b, user)})


@require("customer", "admin")
async def cancel_booking(request: Request):
    user = request.state.user
    data = await parse_body(request, ReasonIn)
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if user["role"] == "customer" and b["customer_id"] != user["id"]:
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        new = next_status("cancel", b["status"], user["role"])
        if not new:
            raise HTTPException(409, tr("Bu holatda buyurtmani bekor qilib bo'lmaydi"))
        if user["role"] == "admin" and not data.reason:
            raise HTTPException(422, tr("Bekor qilish sababini yozing"))
        late = False
        percent = 100
        if user["role"] == "customer" and b["status"] == "accepted":
            hours = (parse_dt(b["scheduled_at"]) - now_local()).total_seconds() / 3600
            terms = terms_of(db, b)                 # mijoz rozi bo'lgan shartlar, keyin o'zgartirilgan sozlama emas
            if hours < terms["free_cancel_hours"]:
                late, percent = True, terms["late_refund_percent"]
        cur = db.execute("UPDATE bookings SET status = 'cancelled', cancel_reason = ?, cancelled_by = ?, updated_at = datetime('now') "
                         "WHERE id = ? AND status = ?", (data.reason, user["role"], b["id"], b["status"]))
        if cur.rowcount != 1:
            raise HTTPException(409, tr("Buyurtma holati o'zgargan. Sahifani yangilang"))
        refunded = _refund(db, b, percent)
        forget_location(db, b["id"])
        add_event(db, b["id"], "cancelled_late" if late else "cancelled", user["id"], data.reason)
        if b["cleaner_id"]:
            notify(db, b["cleaner_id"], "booking_cancelled", "/#/cleaner/jobs", number=b["id"])
        if user["role"] == "admin":
            notify(db, b["customer_id"], "booking_cancelled_admin", f"/#/customer/bookings/{b['id']}", number=b["id"])
            audit(db, request, "booking_cancelled", "booking", b["id"], reason=data.reason)
        fresh = one(db.execute("SELECT * FROM bookings WHERE id = ?", (b["id"],)))
        return ok({"booking": booking_view(db, fresh, user), "refunded": refunded, "late": late})


@require("customer")
async def confirm_booking(request: Request):
    user = request.state.user
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if b["customer_id"] != user["id"] or b["status"] != "completed":
            raise HTTPException(409, tr("Ish hali yakunlanmagan"))
        if not b["confirmed_at"]:                  # takroriy bosish yangi hodisa va xabar yaratmaydi
            db.execute("UPDATE bookings SET confirmed_at = datetime('now') WHERE id = ?", (b["id"],))
            add_event(db, b["id"], "confirmed", user["id"])
            notify(db, b["cleaner_id"], "work_confirmed", "/#/cleaner/jobs", number=b["id"])
        return ok({"booking": booking_view(db, one(db.execute("SELECT * FROM bookings WHERE id = ?", (b["id"],))), user)})


@require("customer")
async def review_booking(request: Request):
    user = request.state.user
    data = await parse_body(request, ReviewIn)
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if b["customer_id"] != user["id"]:
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        if b["status"] != "completed" or not b["cleaner_id"]:
            raise HTTPException(409, tr("Sharh faqat yakunlangan buyurtmaga qoldiriladi"))
        try:
            db.execute("INSERT INTO reviews (booking_id, customer_id, cleaner_id, rating, comment, publish_ok) VALUES (?, ?, ?, ?, ?, ?)",
                       (b["id"], user["id"], b["cleaner_id"], data.rating, data.comment, int(data.publish_ok)))
        except sqlite3.IntegrityError:
            raise HTTPException(409, tr("Bu buyurtmaga sharh allaqachon qoldirilgan"))
        db.execute("UPDATE bookings SET confirmed_at = COALESCE(confirmed_at, datetime('now')) WHERE id = ?", (b["id"],))
        notify(db, b["cleaner_id"], "review_new", "/#/cleaner/reviews", number=b["id"], rating=data.rating)
        return ok({"booking": booking_view(db, one(db.execute("SELECT * FROM bookings WHERE id = ?", (b["id"],))), user)}, 201)


@require("customer", "cleaner")
async def complain(request: Request):
    user = request.state.user
    data = await parse_body(request, ComplaintIn)
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if user["id"] not in (b["customer_id"], b["cleaner_id"]):
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        if db.execute("SELECT COUNT(*) FROM complaints WHERE booking_id = ? AND author_id = ? AND status IN ('open', 'in_review')", (b["id"], user["id"])).fetchone()[0]:
            raise HTTPException(409, tr("Bu buyurtma bo'yicha shikoyatingiz ko'rib chiqilmoqda"))
        against = b["cleaner_id"] if user["id"] == b["customer_id"] else b["customer_id"]
        cur = db.execute("INSERT INTO complaints (booking_id, author_id, against_id, reason) VALUES (?, ?, ?, ?)", (b["id"], user["id"], against, data.reason))
        notify_admins(db, "complaint_new", "/#/admin/complaints", number=b["id"])
        return ok({"id": cur.lastrowid}, 201)


# ---------------- Tozalovchi ----------------
def _require_approved(db, user: dict) -> None:
    if not cleaner_approved(db, user["id"]):
        raise HTTPException(403, tr("Arizangiz hali tasdiqlanmagan"))


@require("cleaner")
async def offers(request: Request):
    user = request.state.user
    with get_db() as db:
        _require_approved(db, user)
        items = rows(db.execute("""
            SELECT b.* FROM bookings b WHERE b.status = 'pending' AND b.scheduled_at > ?
              AND b.area_id IN (SELECT area_id FROM cleaner_areas WHERE user_id = ?) ORDER BY b.scheduled_at LIMIT 50""",
                                (fmt_dt(now_local()), user["id"])))
        busy = rows(db.execute("SELECT scheduled_at, ends_at FROM bookings WHERE cleaner_id = ? AND status IN ('accepted', 'in_progress')", (user["id"],)))
        out = []
        for b in items:
            v = booking_view(db, b, user)
            v["conflict"] = any(b["scheduled_at"] < x["ends_at"] and x["scheduled_at"] < b["ends_at"] for x in busy)
            out.append(v)
    return ok({"items": out})


def _conflict(db, cleaner_id: int, b: dict) -> bool:
    return bool(db.execute("SELECT 1 FROM bookings WHERE cleaner_id = ? AND status IN ('accepted', 'in_progress') AND id != ? "
                           "AND scheduled_at < ? AND ends_at > ?", (cleaner_id, b["id"], b["ends_at"], b["scheduled_at"])).fetchone())


@require("cleaner")
async def accept(request: Request):
    user = request.state.user
    with get_db(immediate=True) as db:
        _require_approved(db, user)
        b = get_visible(db, path_int(request), user)
        if not next_status("accept", b["status"], "cleaner"):
            raise HTTPException(409, tr("Bu buyurtmani allaqachon boshqa tozalovchi qabul qilgan"))
        require_partner_signature(db, user["id"])
        if _conflict(db, user["id"], b):
            raise HTTPException(409, tr("Bu vaqtda sizda boshqa ish bor"))
        # Shartli UPDATE: ikki tozalovchi bir vaqtda bossa, faqat bittasi yutadi
        cur = db.execute("UPDATE bookings SET cleaner_id = ?, status = 'accepted', updated_at = datetime('now') "
                         "WHERE id = ? AND status = 'pending' AND cleaner_id IS NULL", (user["id"], b["id"]))
        if cur.rowcount != 1:
            raise HTTPException(409, tr("Bu buyurtmani allaqachon boshqa tozalovchi qabul qilgan"))
        add_event(db, b["id"], "accepted", user["id"])
        notify(db, b["customer_id"], "booking_accepted", f"/#/customer/bookings/{b['id']}", number=b["id"], cleaner=user["full_name"])
        return ok({"booking": booking_view(db, one(db.execute("SELECT * FROM bookings WHERE id = ?", (b["id"],))), user)})


@require("cleaner")
async def release(request: Request):
    user = request.state.user
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if b["cleaner_id"] != user["id"] or not next_status("release", b["status"], "cleaner"):
            raise HTTPException(409, tr("Bu buyurtmadan voz kechib bo'lmaydi"))
        hours = (parse_dt(b["scheduled_at"]) - now_local()).total_seconds() / 3600
        if hours < get_setting(db, "booking")["free_cancel_hours"]:
            raise HTTPException(409, tr("Ishga {n} soatdan kam qolgan. Administrator bilan bog'laning", n=get_setting(db, "booking")["free_cancel_hours"]))
        db.execute("UPDATE bookings SET cleaner_id = NULL, status = 'pending', updated_at = datetime('now') WHERE id = ?", (b["id"],))
        forget_location(db, b["id"])
        add_event(db, b["id"], "released", user["id"])
        notify(db, b["customer_id"], "booking_released", f"/#/customer/bookings/{b['id']}", number=b["id"])
        return ok({"booking": booking_view(db, one(db.execute("SELECT * FROM bookings WHERE id = ?", (b["id"],))), user)})


@require("cleaner")
async def start(request: Request):
    user = request.state.user
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if b["cleaner_id"] != user["id"] or not next_status("start", b["status"], "cleaner"):
            raise HTTPException(409, tr("Ishni hozir boshlab bo'lmaydi"))
        if now_local() < parse_dt(b["scheduled_at"]) - timedelta(minutes=START_EARLY_MINUTES):
            raise HTTPException(409, tr("Ishni boshlash vaqti hali kelmagan"))
        db.execute("UPDATE bookings SET status = 'in_progress', updated_at = datetime('now') WHERE id = ?", (b["id"],))
        add_event(db, b["id"], "started", user["id"])
        notify(db, b["customer_id"], "work_started", f"/#/customer/bookings/{b['id']}", number=b["id"])
        return ok({"booking": booking_view(db, one(db.execute("SELECT * FROM bookings WHERE id = ?", (b["id"],))), user)})


@require("cleaner")
async def complete(request: Request):
    user = request.state.user
    data = await parse_body(request, CompleteIn)
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if b["cleaner_id"] != user["id"] or not next_status("complete", b["status"], "cleaner"):
            raise HTTPException(409, tr("Ishni hozir yakunlab bo'lmaydi"))
        paid = "paid" if b["payment_status"] == "unpaid" else b["payment_status"]   # naqd pul ish tugaganda olinadi
        db.execute("UPDATE bookings SET status = 'completed', completion_report = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?",
                   (data.report, paid, b["id"]))
        forget_location(db, b["id"])
        if b["payment_status"] == "unpaid":
            db.execute("INSERT INTO payments (booking_id, provider, amount, status) VALUES (?, 'cash', ?, 'paid')", (b["id"], b["price_total"]))
        add_event(db, b["id"], "completed", user["id"], data.report)
        notify(db, b["customer_id"], "work_completed", f"/#/customer/bookings/{b['id']}", number=b["id"])
        return ok({"booking": booking_view(db, one(db.execute("SELECT * FROM bookings WHERE id = ?", (b["id"],))), user)})


# ---------------- Admin ----------------
@require("admin")
async def assign(request: Request):
    user = request.state.user
    data = await parse_body(request, AssignIn)
    with get_db(immediate=True) as db:
        b = one(db.execute("SELECT * FROM bookings WHERE id = ?", (path_int(request),)))
        if not b:
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        if b["status"] not in ("pending", "accepted", "in_progress"):
            raise HTTPException(409, tr("Yakunlangan yoki bekor qilingan buyurtmaga tozalovchi biriktirib bo'lmaydi"))
        if data.cleaner_id is None:
            if b["status"] == "in_progress":
                raise HTTPException(409, tr("Jarayondagi ishdan tozalovchini olib bo'lmaydi"))
            db.execute("UPDATE bookings SET cleaner_id = NULL, status = 'pending', updated_at = datetime('now') WHERE id = ?", (b["id"],))
            forget_location(db, b["id"])
            add_event(db, b["id"], "unassigned", user["id"])
        else:
            cl = one(db.execute("SELECT u.id, u.full_name FROM users u JOIN cleaner_profiles cp ON cp.user_id = u.id "
                                "WHERE u.id = ? AND u.role = 'cleaner' AND u.is_active = 1 AND cp.status = 'approved'", (data.cleaner_id,)))
            if not cl:
                raise HTTPException(422, tr("Tozalovchi topilmadi yoki tasdiqlanmagan"))
            require_partner_signature(db, cl["id"])
            if _conflict(db, cl["id"], b):
                raise HTTPException(409, tr("Bu vaqtda tozalovchida boshqa ish bor"))
            status = "accepted" if b["status"] == "pending" else b["status"]
            db.execute("UPDATE bookings SET cleaner_id = ?, status = ?, updated_at = datetime('now') WHERE id = ?", (cl["id"], status, b["id"]))
            if b["cleaner_id"] != cl["id"]:
                forget_location(db, b["id"])
            add_event(db, b["id"], "assigned", user["id"], cl["full_name"])
            notify(db, cl["id"], "job_assigned", "/#/cleaner/jobs", number=b["id"])
            notify(db, b["customer_id"], "booking_accepted", f"/#/customer/bookings/{b['id']}", number=b["id"], cleaner=cl["full_name"])
            if b["cleaner_id"] and b["cleaner_id"] != cl["id"]:
                notify(db, b["cleaner_id"], "job_taken_away", "/#/cleaner/jobs", number=b["id"])
        audit(db, request, "booking_assigned", "booking", b["id"], cleaner_id=data.cleaner_id)
        return ok({"booking": booking_view(db, one(db.execute("SELECT * FROM bookings WHERE id = ?", (b["id"],))), user)})


routes = [
    Route("/api/bookings", create_booking, methods=["POST"]),
    Route("/api/bookings", list_bookings, methods=["GET"]),
    Route("/api/bookings/{id}", get_booking, methods=["GET"]),
    Route("/api/bookings/{id}/cancel", cancel_booking, methods=["POST"]),
    Route("/api/bookings/{id}/confirm", confirm_booking, methods=["POST"]),
    Route("/api/bookings/{id}/review", review_booking, methods=["POST"]),
    Route("/api/bookings/{id}/complaint", complain, methods=["POST"]),
    Route("/api/bookings/{id}/accept", accept, methods=["POST"]),
    Route("/api/bookings/{id}/release", release, methods=["POST"]),
    Route("/api/bookings/{id}/start", start, methods=["POST"]),
    Route("/api/bookings/{id}/complete", complete, methods=["POST"]),
    Route("/api/bookings/{id}/assign", assign, methods=["POST"]),
    Route("/api/cleaner/offers", offers, methods=["GET"]),
]
