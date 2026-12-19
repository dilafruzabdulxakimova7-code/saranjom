"""Mijoz va tozalovchi kabinetlari: manzillar, sevimlilar, tozalovchi profili, boshqaruv paneli, chat, bildirishnomalar."""
import json
from datetime import datetime, timedelta
import sqlite3

from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import Response
from starlette.routing import Route

from ..db import get_db, one, rows
from ..i18n import tr
from ..levels import progress
from ..schemas import AddressIn, CleanerProfileIn, MessageIn, PrefsIn
from ..security import message_limiter, require
from ..utils import fmt_dt, now_local, notify, notify_admins, ok, parse_body, path_int, q_int
from .bookings import booking_view, cleaner_approved, get_visible


# ---------------- Manzillar ----------------
def _addr_rows(db, user_id: int) -> list[dict]:
    return rows(db.execute("SELECT a.*, ar.name_uz AS area_name_uz, ar.name_ru AS area_name_ru, ar.name_en AS area_name_en FROM addresses a JOIN areas ar ON ar.id = a.area_id "
                           "WHERE a.user_id = ? ORDER BY a.id DESC", (user_id,)))


@require("customer")
async def list_addresses(request: Request):
    with get_db() as db:
        return ok({"items": _addr_rows(db, request.state.user["id"])})


@require("customer")
async def create_address(request: Request):
    user = request.state.user
    data = await parse_body(request, AddressIn)
    with get_db(immediate=True) as db:
        if not db.execute("SELECT 1 FROM areas WHERE id = ? AND is_active = 1", (data.area_id,)).fetchone():
            raise HTTPException(422, tr("Hudud topilmadi yoki faol emas"))
        if db.execute("SELECT COUNT(*) FROM addresses WHERE user_id = ?", (user["id"],)).fetchone()[0] >= 10:
            raise HTTPException(409, tr("Ko'pi bilan 10 ta manzil saqlash mumkin"))
        cur = db.execute("INSERT INTO addresses (user_id, label, area_id, street, apartment, notes, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                         (user["id"], data.label, data.area_id, data.street, data.apartment, data.notes, data.lat, data.lng))
        item = next(a for a in _addr_rows(db, user["id"]) if a["id"] == cur.lastrowid)
    return ok({"item": item}, 201)


@require("customer")
async def update_address(request: Request):
    user = request.state.user
    data = await parse_body(request, AddressIn)
    with get_db(immediate=True) as db:
        if not db.execute("SELECT 1 FROM addresses WHERE id = ? AND user_id = ?", (path_int(request), user["id"])).fetchone():
            raise HTTPException(404, tr("Manzil topilmadi"))
        if not db.execute("SELECT 1 FROM areas WHERE id = ? AND is_active = 1", (data.area_id,)).fetchone():
            raise HTTPException(422, tr("Hudud topilmadi yoki faol emas"))
        db.execute("UPDATE addresses SET label = ?, area_id = ?, street = ?, apartment = ?, notes = ?, lat = ?, lng = ? WHERE id = ?",
                   (data.label, data.area_id, data.street, data.apartment, data.notes, data.lat, data.lng, path_int(request)))
    return ok()


@require("customer")
async def delete_address(request: Request):
    user = request.state.user
    with get_db() as db:
        cur = db.execute("DELETE FROM addresses WHERE id = ? AND user_id = ?", (path_int(request), user["id"]))
        if cur.rowcount != 1:
            raise HTTPException(404, tr("Manzil topilmadi"))
    return ok()


# ---------------- Sevimlilar ----------------
@require("customer")
async def favorites(request: Request):
    with get_db() as db:
        return ok({"items": [r["service_id"] for r in db.execute("SELECT service_id FROM favorites WHERE user_id = ?", (request.state.user["id"],)).fetchall()]})


@require("customer")
async def toggle_favorite(request: Request):
    user = request.state.user
    sid = path_int(request)
    with get_db(immediate=True) as db:
        if not db.execute("SELECT 1 FROM services WHERE id = ?", (sid,)).fetchone():
            raise HTTPException(404, tr("Xizmat topilmadi yoki faol emas"))
        if db.execute("DELETE FROM favorites WHERE user_id = ? AND service_id = ?", (user["id"], sid)).rowcount:
            return ok({"favorite": False})
        db.execute("INSERT INTO favorites (user_id, service_id) VALUES (?, ?)", (user["id"], sid))
    return ok({"favorite": True})


# ---------------- Boshqaruv panellari ----------------
@require("customer")
async def customer_dashboard(request: Request):
    user = request.state.user
    with get_db() as db:
        c = one(db.execute("""SELECT COUNT(*) AS total,
                SUM(status IN ('pending', 'accepted', 'in_progress')) AS active,
                SUM(status = 'completed') AS completed,
                SUM(status = 'completed' AND confirmed_at IS NULL) AS to_confirm,
                COALESCE(SUM(CASE WHEN status = 'completed' THEN price_total END), 0) AS spent
            FROM bookings WHERE customer_id = ?""", (user["id"],)))
        nxt = one(db.execute("SELECT * FROM bookings WHERE customer_id = ? AND status IN ('pending', 'accepted') AND scheduled_at >= ? "
                             "ORDER BY scheduled_at LIMIT 1", (user["id"], fmt_dt(now_local()))))
        to_review = rows(db.execute("SELECT * FROM bookings b WHERE customer_id = ? AND status = 'completed' AND cleaner_id IS NOT NULL "
                                    "AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.booking_id = b.id) ORDER BY scheduled_at DESC LIMIT 5", (user["id"],)))
        live = one(db.execute("SELECT * FROM bookings WHERE customer_id = ? AND status = 'in_progress' ORDER BY scheduled_at DESC LIMIT 1", (user["id"],)))
        last = one(db.execute("SELECT id, service_id, service_name_uz, service_name_ru, service_name_en, scheduled_at FROM bookings WHERE customer_id = ? AND status = 'completed' "
                              "ORDER BY scheduled_at DESC, id DESC LIMIT 1", (user["id"],)))
        now = now_local()
        months = [f"{n // 12:04d}-{n % 12 + 1:02d}" for n in range(now.year * 12 + now.month - 6, now.year * 12 + now.month)]
        by_month = {r["m"]: r["total"] for r in db.execute("SELECT substr(scheduled_at, 1, 7) AS m, SUM(price_total) AS total FROM bookings WHERE customer_id = ? AND status = 'completed' "
                                                           "AND substr(scheduled_at, 1, 7) >= ? GROUP BY m", (user["id"], months[0]))}
        count = lambda sql: db.execute(sql, (user["id"],)).fetchone()[0]  # noqa: E731
        setup = {"addresses": count("SELECT COUNT(*) FROM addresses WHERE user_id = ?"), "bookings": count("SELECT COUNT(*) FROM bookings WHERE customer_id = ? AND status <> 'cancelled'"),
                 "reviews": count("SELECT COUNT(*) FROM reviews WHERE customer_id = ?"), "passkeys": count("SELECT COUNT(*) FROM passkeys WHERE user_id = ?"),
                 "favorites": count("SELECT COUNT(*) FROM favorites WHERE user_id = ?")}
        return ok({"counts": {k: c[k] or 0 for k in c}, "next": booking_view(db, nxt, user) if nxt else None, "live": booking_view(db, live, user) if live else None,
                   "to_review": [booking_view(db, b, user) for b in to_review], "last_completed": last, "setup": setup,
                   "monthly": [{"month": m, "total": by_month.get(m, 0)} for m in months]})


@require("cleaner")
async def cleaner_dashboard(request: Request):
    user = request.state.user
    with get_db() as db:
        cp = one(db.execute("SELECT * FROM cleaner_profiles WHERE user_id = ?", (user["id"],)))
        if cp:
            cp["area_ids"] = [r["area_id"] for r in db.execute("SELECT area_id FROM cleaner_areas WHERE user_id = ?", (user["id"],)).fetchall()]
        out = {"profile": cp}
        if cp and cp["status"] == "approved":
            now = now_local()
            month = now.strftime("%Y-%m")
            c = one(db.execute("""SELECT SUM(status IN ('accepted', 'in_progress')) AS upcoming, SUM(status = 'completed') AS completed,
                    COALESCE(SUM(CASE WHEN status = 'completed' THEN cleaner_payout END), 0) AS earned,
                    COALESCE(SUM(CASE WHEN status = 'completed' AND substr(scheduled_at, 1, 7) = ? THEN cleaner_payout END), 0) AS earned_month
                FROM bookings WHERE cleaner_id = ?""", (month, user["id"])))
            offers = db.execute("SELECT COUNT(*) FROM bookings WHERE status = 'pending' AND scheduled_at > ? AND area_id IN "
                                "(SELECT area_id FROM cleaner_areas WHERE user_id = ?)", (fmt_dt(now), user["id"])).fetchone()[0]
            rt = one(db.execute("SELECT ROUND(AVG(rating), 1) AS avg, COUNT(*) AS n FROM reviews WHERE cleaner_id = ? AND is_hidden = 0", (user["id"],)))
            today = rows(db.execute("SELECT * FROM bookings WHERE cleaner_id = ? AND status IN ('accepted', 'in_progress') AND substr(scheduled_at, 1, 10) = ? "
                                    "ORDER BY scheduled_at", (user["id"], now.strftime("%Y-%m-%d"))))
            months = [f"{n // 12:04d}-{n % 12 + 1:02d}" for n in range(now.year * 12 + now.month - 6, now.year * 12 + now.month)]
            by_month = {r["m"]: r["total"] for r in db.execute("SELECT substr(scheduled_at, 1, 7) AS m, SUM(cleaner_payout) AS total FROM bookings "
                                                               "WHERE cleaner_id = ? AND status = 'completed' AND substr(scheduled_at, 1, 7) >= ? GROUP BY m", (user["id"], months[0])).fetchall()}
            dist = {str(n): 0 for n in range(1, 6)}
            for r in db.execute("SELECT rating, COUNT(*) AS n FROM reviews WHERE cleaner_id = ? AND is_hidden = 0 GROUP BY rating", (user["id"],)):
                dist[str(r["rating"])] = r["n"]
            out["rating_dist"] = dist
            out["level"] = progress(c["completed"] or 0, rt["avg"], rt["n"])
            out["monthly"] = [{"month": m, "total": by_month.get(m, 0)} for m in months]
            out.update(counts={"offers": offers, "upcoming": c["upcoming"] or 0, "completed": c["completed"] or 0},
                       earnings={"total": c["earned"], "month": c["earned_month"]}, rating=rt,
                       today=[booking_view(db, b, user) for b in today])
        return ok(out)


def _valid_date(value: str | None, fmt: str):
    try:
        return datetime.strptime(value or "", fmt)
    except ValueError:
        raise HTTPException(422, tr("Sana noto'g'ri"))


@require("cleaner")
async def cleaner_schedule(request: Request):
    """Bir haftalik jadval: faqat o'zining qabul qilingan, bajarilayotgan va bajarilgan ishlari."""
    user = request.state.user
    start = _valid_date(request.query_params.get("start"), "%Y-%m-%d")
    end = start + timedelta(days=7)
    with get_db() as db:
        items = [booking_view(db, b, user) for b in rows(db.execute(
            "SELECT * FROM bookings WHERE cleaner_id = ? AND status IN ('accepted', 'in_progress', 'completed') AND substr(scheduled_at, 1, 10) >= ? AND substr(scheduled_at, 1, 10) < ? "
            "ORDER BY scheduled_at", (user["id"], start.strftime("%Y-%m-%d"), end.strftime("%Y-%m-%d"))))]
    return ok({"items": items, "start": start.strftime("%Y-%m-%d")})


@require("cleaner")
async def cleaner_earnings(request: Request):
    user = request.state.user
    month = request.query_params.get("month") or now_local().strftime("%Y-%m")
    first = _valid_date(month, "%Y-%m")
    prev = (first.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
    with get_db() as db:
        def total(m: str) -> dict:
            return one(db.execute("SELECT COUNT(*) AS jobs, COALESCE(SUM(cleaner_payout), 0) AS total FROM bookings WHERE cleaner_id = ? AND status = 'completed' AND substr(scheduled_at, 1, 7) = ?", (user["id"], m)))
        now, before = total(month), total(prev)
        by_service = rows(db.execute("SELECT service_name_uz AS name_uz, service_name_ru AS name_ru, service_name_en AS name_en, COUNT(*) AS count, SUM(cleaner_payout) AS total FROM bookings "
                                     "WHERE cleaner_id = ? AND status = 'completed' AND substr(scheduled_at, 1, 7) = ? GROUP BY service_id ORDER BY total DESC", (user["id"], month)))
        items = rows(db.execute("SELECT id, scheduled_at, service_name_uz, service_name_ru, service_name_en, area_name_uz, area_name_ru, area_name_en, cleaner_payout AS payout FROM bookings "
                                "WHERE cleaner_id = ? AND status = 'completed' AND substr(scheduled_at, 1, 7) = ? ORDER BY scheduled_at DESC, id DESC", (user["id"], month)))
        months = [r["m"] for r in db.execute("SELECT DISTINCT substr(scheduled_at, 1, 7) AS m FROM bookings WHERE cleaner_id = ? AND status = 'completed' ORDER BY m DESC LIMIT 24", (user["id"],))]
        best = db.execute("SELECT MAX(total) FROM (SELECT SUM(cleaner_payout) AS total FROM bookings WHERE cleaner_id = ? AND status = 'completed' GROUP BY substr(scheduled_at, 1, 7))", (user["id"],)).fetchone()[0] or 0
    return ok({"month": month, "total": now["total"], "jobs": now["jobs"], "avg": round(now["total"] / now["jobs"]) if now["jobs"] else 0, "prev_total": before["total"],
               "best_month_total": best, "by_service": by_service, "items": items, "months": months})


@require("cleaner")
async def cleaner_update(request: Request):
    user = request.state.user
    data = await parse_body(request, CleanerProfileIn)
    with get_db(immediate=True) as db:
        if not db.execute("SELECT 1 FROM cleaner_profiles WHERE user_id = ?", (user["id"],)).fetchone():
            raise HTTPException(404, tr("Profil topilmadi"))
        sets, params = [], []
        for col, val in (("bio", data.bio), ("experience_years", data.experience_years), ("is_available", None if data.is_available is None else int(data.is_available)),
                         ("show_publicly", None if data.show_publicly is None else int(data.show_publicly))):
            if val is not None:
                sets.append(f"{col} = ?"); params.append(val)
        if sets:
            db.execute(f"UPDATE cleaner_profiles SET {', '.join(sets)} WHERE user_id = ?", (*params, user["id"]))
        if data.area_ids is not None:
            ids = list(dict.fromkeys(data.area_ids))
            if ids:
                found = db.execute(f"SELECT COUNT(*) FROM areas WHERE is_active = 1 AND id IN ({','.join('?' * len(ids))})", ids).fetchone()[0]
                if found != len(ids):
                    raise HTTPException(422, tr("Hudud topilmadi yoki faol emas"))
            db.execute("DELETE FROM cleaner_areas WHERE user_id = ?", (user["id"],))
            db.executemany("INSERT INTO cleaner_areas (user_id, area_id) VALUES (?, ?)", [(user["id"], i) for i in ids])
    return ok()


@require("cleaner")
async def reapply(request: Request):
    user = request.state.user
    with get_db(immediate=True) as db:
        cur = db.execute("UPDATE cleaner_profiles SET status = 'pending', reject_reason = NULL WHERE user_id = ? AND status = 'rejected'", (user["id"],))
        if cur.rowcount != 1:
            raise HTTPException(409, tr("Qayta ariza faqat rad etilgandan keyin topshiriladi"))
        notify_admins(db, "application_new", "/#/admin/cleaners?status=pending", name=user["full_name"])
    return ok()


@require("cleaner")
async def cleaner_reviews(request: Request):
    user = request.state.user
    with get_db() as db:
        items = rows(db.execute("SELECT r.rating, r.comment, r.created_at, r.booking_id FROM reviews r WHERE r.cleaner_id = ? AND r.is_hidden = 0 "
                                "ORDER BY r.id DESC LIMIT 50", (user["id"],)))
    return ok({"items": items})


# ---------------- Chat ----------------
def _chat_access(db, user: dict, booking_id: int) -> dict:
    b = get_visible(db, booking_id, user)
    if user["role"] != "admin" and user["id"] not in (b["customer_id"], b["cleaner_id"]):
        raise HTTPException(404, tr("Buyurtma topilmadi"))
    if not b["cleaner_id"]:
        raise HTTPException(409, tr("Chat tozalovchi buyurtmani qabul qilgandan keyin ochiladi"))
    return b


@require()
async def list_messages(request: Request):
    user = request.state.user
    after = q_int(request, "after", 0, 0)
    with get_db() as db:
        b = _chat_access(db, user, path_int(request))
        items = rows(db.execute("SELECT m.id, m.sender_id, m.body, m.created_at, u.full_name AS sender FROM messages m JOIN users u ON u.id = m.sender_id "
                                "WHERE m.booking_id = ? AND m.id > ? ORDER BY m.id LIMIT 200", (b["id"], after)))
        if items:
            db.execute("INSERT INTO message_reads (booking_id, user_id, last_id) VALUES (?, ?, ?) "
                       "ON CONFLICT(booking_id, user_id) DO UPDATE SET last_id = MAX(last_id, excluded.last_id)", (b["id"], user["id"], items[-1]["id"]))
        for m in items:
            m["mine"] = m["sender_id"] == user["id"]
        return ok({"items": items, "open": b["status"] in ("accepted", "in_progress", "completed")})


@require()
async def send_message(request: Request):
    user = request.state.user
    if not message_limiter.hit(f"u{user['id']}"):
        raise HTTPException(429, tr("Juda ko'p xabar. Biroz kuting"))
    data = await parse_body(request, MessageIn)
    with get_db(immediate=True) as db:
        b = _chat_access(db, user, path_int(request))
        if b["status"] not in ("accepted", "in_progress", "completed"):
            raise HTTPException(409, tr("Bu buyurtmada chat yopilgan"))
        dup = db.execute("SELECT id FROM messages WHERE sender_id = ? AND client_id = ?", (user["id"], data.client_id)).fetchone() if data.client_id else None
        if dup:   # qayta yuborilgan xabar (tarmoq xatosidan keyin) — takrorlanmaydi
            return ok({"id": dup["id"], "duplicate": True})
        cur = db.execute("INSERT INTO messages (booking_id, sender_id, body, client_id) VALUES (?, ?, ?, ?)", (b["id"], user["id"], data.body, data.client_id))
        for other in {b["customer_id"], b["cleaner_id"]} - {user["id"]}:
            notify(db, other, "message_new", f"/#/chat/{b['id']}", number=b["id"], sender=user["full_name"])
        return ok({"id": cur.lastrowid, "duplicate": False}, 201)


@require()
async def get_prefs(request: Request):
    with get_db() as db:
        row = db.execute("SELECT prefs FROM users WHERE id = ?", (request.state.user["id"],)).fetchone()
    stored = json.loads(row["prefs"] or "{}")
    return ok({"prefs": {"chat": stored.get("chat", True), "offers": stored.get("offers", True)}})


@require()
async def put_prefs(request: Request):
    data = await parse_body(request, PrefsIn)
    with get_db(immediate=True) as db:
        db.execute("UPDATE users SET prefs = ? WHERE id = ?", (json.dumps({"chat": data.chat, "offers": data.offers}), request.state.user["id"]))
    return ok({"prefs": {"chat": data.chat, "offers": data.offers}})


def _own_view(b: dict, uid: int) -> dict:
    """Eksportdagi buyurtma ilovadagi bilan bir xil ko'rinadi: mijoz to'lagan summani, tozalovchi esa faqat o'z ulushini (`cleaner_payout`) oladi — umumiy narx va komissiya tozalovchiga ko'rsatilmaydi."""
    b = dict(b)
    if b["customer_id"] == uid:
        b.pop("cleaner_payout")
    else:
        b.pop("price_total")
    b.pop("customer_id"), b.pop("cleaner_id")
    return b


@require()
async def export_data(request: Request):
    """Foydalanuvchi o'z ma'lumotlarini yuklab oladi (JSON). Parol xeshi, sessiya tokenlari va boshqa odamlar ma'lumoti kirmaydi."""
    user = request.state.user
    with get_db() as db:
        profile = one(db.execute("SELECT id, full_name, email, phone, role, lang, email_verified, created_at FROM users WHERE id = ?", (user["id"],)))
        data = {
            "exported_at": fmt_dt(now_local()), "profile": profile,
            "addresses": rows(db.execute("SELECT label, street, apartment, notes, area_id, created_at FROM addresses WHERE user_id = ?", (user["id"],))),
            "bookings": [_own_view(b, user["id"]) for b in rows(db.execute(
                "SELECT id, status, customer_id, cleaner_id, service_name_uz, area_name_uz, scheduled_at, price_total, cleaner_payout, payment_method, payment_status, rooms, bathrooms, created_at "
                "FROM bookings WHERE customer_id = ? OR cleaner_id = ? ORDER BY id", (user["id"], user["id"])))],
            "reviews": rows(db.execute("SELECT booking_id, rating, comment, created_at FROM reviews WHERE customer_id = ? OR cleaner_id = ? ORDER BY id", (user["id"], user["id"]))),
            "favorites": [r["service_id"] for r in db.execute("SELECT service_id FROM favorites WHERE user_id = ?", (user["id"],))],
            "devices": rows(db.execute("SELECT user_agent, ip, created_at, last_seen FROM sessions WHERE user_id = ? AND revoked_at IS NULL", (user["id"],))),
            "passkeys": rows(db.execute("SELECT name, created_at, last_used_at FROM passkeys WHERE user_id = ?", (user["id"],))),
            "notifications_total": db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ?", (user["id"],)).fetchone()[0],
            "payments": rows(db.execute("SELECT p.booking_id, p.provider, p.amount, p.status, p.created_at FROM payments p JOIN bookings b ON b.id = p.booking_id "
                                        "WHERE b.customer_id = ? ORDER BY p.id", (user["id"],))),
            "settlements": rows(db.execute("SELECT amount, method, note, created_at FROM settlements WHERE cleaner_id = ? ORDER BY id", (user["id"],))),
            "agreements": rows(db.execute("SELECT kind, version, full_name, accepted_at, ip FROM agreements WHERE user_id = ? ORDER BY id", (user["id"],))),
        }
    return Response(json.dumps(data, ensure_ascii=False, indent=2), media_type="application/json", headers={"content-disposition": f'attachment; filename="saranjom-data-{user["id"]}.json"'})


@require()
async def conversations(request: Request):
    user = request.state.user
    with get_db() as db:
        if user["role"] == "admin":
            cond, params = "1 = 1", []
        else:
            cond, params = "(b.customer_id = ? OR b.cleaner_id = ?)", [user["id"], user["id"]]
        items = rows(db.execute(f"""
            SELECT b.id AS booking_id, b.status, b.service_name_uz, b.service_name_ru, b.service_name_en, b.scheduled_at,
                   cu.full_name AS customer, cl.full_name AS cleaner,
                   (SELECT body FROM messages WHERE booking_id = b.id ORDER BY id DESC LIMIT 1) AS last_body,
                   (SELECT created_at FROM messages WHERE booking_id = b.id ORDER BY id DESC LIMIT 1) AS last_at,
                   (SELECT COUNT(*) FROM messages m WHERE m.booking_id = b.id AND m.sender_id != ?
                      AND m.id > COALESCE((SELECT last_id FROM message_reads r WHERE r.booking_id = b.id AND r.user_id = ?), 0)) AS unread
            FROM bookings b JOIN users cu ON cu.id = b.customer_id LEFT JOIN users cl ON cl.id = b.cleaner_id
            WHERE b.cleaner_id IS NOT NULL AND {cond} AND (b.status != 'cancelled' OR EXISTS (SELECT 1 FROM messages WHERE booking_id = b.id))
            ORDER BY COALESCE(last_at, b.scheduled_at) DESC LIMIT 60""", (user["id"], user["id"], *params)))
        for it in items:
            it["peer"] = {"customer": it["cleaner"], "cleaner": it["customer"]}.get(user["role"], f"{it['customer']} / {it['cleaner']}")
    return ok({"items": items})


# ---------------- Bildirishnomalar ----------------
@require()
async def notifications(request: Request):
    user = request.state.user
    with get_db() as db:
        items = rows(db.execute("SELECT id, type, params, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50", (user["id"],)))
        unread = db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0", (user["id"],)).fetchone()[0]
    for it in items:
        it["params"] = json.loads(it["params"])
    return ok({"items": items, "unread": unread})


@require()
async def notifications_read(request: Request):
    user = request.state.user
    with get_db() as db:
        db.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0", (user["id"],))
    return ok()


@require()
async def notification_read(request: Request):
    user = request.state.user
    with get_db() as db:
        db.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND id = ?", (user["id"], path_int(request)))
    return ok()


routes = [
    Route("/api/addresses", list_addresses, methods=["GET"]),
    Route("/api/addresses", create_address, methods=["POST"]),
    Route("/api/addresses/{id}", update_address, methods=["PUT"]),
    Route("/api/addresses/{id}", delete_address, methods=["DELETE"]),
    Route("/api/favorites", favorites, methods=["GET"]),
    Route("/api/favorites/{id}", toggle_favorite, methods=["POST"]),
    Route("/api/customer/dashboard", customer_dashboard, methods=["GET"]),
    Route("/api/cleaner/dashboard", cleaner_dashboard, methods=["GET"]),
    Route("/api/cleaner/schedule", cleaner_schedule, methods=["GET"]),
    Route("/api/cleaner/earnings", cleaner_earnings, methods=["GET"]),
    Route("/api/cleaner/profile", cleaner_update, methods=["PATCH"]),
    Route("/api/cleaner/reviews", cleaner_reviews, methods=["GET"]),
    Route("/api/cleaner/reapply", reapply, methods=["POST"]),
    Route("/api/account/prefs", get_prefs, methods=["GET"]),
    Route("/api/account/prefs", put_prefs, methods=["PUT"]),
    Route("/api/account/export", export_data, methods=["GET"]),
    Route("/api/chats", conversations, methods=["GET"]),
    Route("/api/bookings/{id}/messages", list_messages, methods=["GET"]),
    Route("/api/bookings/{id}/messages", send_message, methods=["POST"]),
    Route("/api/notifications", notifications, methods=["GET"]),
    Route("/api/notifications/read", notifications_read, methods=["POST"]),
    Route("/api/notifications/{id}/read", notification_read, methods=["POST"]),
]
