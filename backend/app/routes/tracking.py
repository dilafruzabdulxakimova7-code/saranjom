"""Joylashuv: tozalovchi yo'lda ekanida nuqtasini yuboradi, mijoz va administrator kuzatadi.

Maxfiylik qoidalari:
  * faqat biriktirilgan tozalovchi yuboradi, faqat ish boshlanishiga `tracking_window_hours` soat qolgandan keyin;
  * faqat shu buyurtma mijozi, tozalovchisi va administrator ko'radi;
  * faqat OXIRGI nuqta saqlanadi (tarix yo'q); ish tugagach, bekor bo'lgach, to'xtatilgach o'chadi.
"""
from datetime import timedelta

from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.routing import Route

from .. import geo, sandbox
from ..config import settings
from ..db import get_db, get_setting, one, rows
from ..i18n import tr
from ..schemas import LocationIn
from ..security import location_limiter, require
from ..utils import add_event, notify, now_local, ok, parse_body, parse_dt, path_int
from .bookings import booking_location, forget_location, get_visible

ACTIVE = ("accepted", "in_progress")
ARRIVED_METERS = 120


def _row(db, b: dict) -> dict | None:
    """Faol ishning hozirgi tozalovchisiga tegishli oxirgi nuqta."""
    if b["status"] not in ACTIVE or not b["cleaner_id"]:
        return None
    return one(db.execute("SELECT *, CAST((julianday('now') - julianday(updated_at)) * 86400 AS INTEGER) AS age_s "
                          "FROM booking_locations WHERE booking_id = ? AND cleaner_id = ?", (b["id"], b["cleaner_id"])))


def _window_open(b: dict, hours: int) -> bool:
    return now_local() >= parse_dt(b["scheduled_at"]) - timedelta(hours=hours)


def payload(db, b: dict, user: dict) -> dict:
    rules = get_setting(db, "map")
    dest = booking_location(db, b, exact_allowed=True)
    row = _row(db, b) if rules["tracking_enabled"] else None
    status = {"accepted": "on_way" if row else "waiting", "in_progress": "on_site", "completed": "done", "cancelled": "cancelled", "pending": "pending"}[b["status"]]
    out = {"enabled": rules["tracking_enabled"], "status": status, "destination": dest, "location": None, "start": None, "distance_m": None, "eta_min": None, "arrived": False,
           "window_hours": rules["tracking_window_hours"], "scheduled_at": b["scheduled_at"],
           "can_share": bool(rules["tracking_enabled"] and b["cleaner_id"] == user["id"] and b["status"] in ACTIVE and _window_open(b, rules["tracking_window_hours"]))}
    if row:
        out["location"] = {"lat": row["lat"], "lng": row["lng"], "accuracy": row["accuracy"], "source": row["source"], "age_s": row["age_s"], "stale": row["age_s"] > geo.STALE_SECONDS}
        out["start"] = {"lat": row["start_lat"], "lng": row["start_lng"]} if row["start_lat"] is not None else None
        meters = geo.distance_m((row["lat"], row["lng"]), (dest["lat"], dest["lng"]))
        out["distance_m"], out["eta_min"], out["arrived"] = meters, geo.eta_minutes(meters), meters <= ARRIVED_METERS
    return out


def _party(db, booking_id: int, user: dict) -> dict:
    """Buyurtma tomoni: mijoz, biriktirilgan tozalovchi yoki administrator. Taklif ko'rayotgan tozalovchi ham kirmaydi."""
    b = get_visible(db, booking_id, user)
    if user["role"] != "admin" and user["id"] not in (b["customer_id"], b["cleaner_id"]):
        raise HTTPException(404, tr("Buyurtma topilmadi"))
    return b


@require()
async def get_tracking(request: Request):
    user = request.state.user
    with get_db() as db:
        return ok({"tracking": payload(db, _party(db, path_int(request), user), user)})


@require("cleaner")
async def share_location(request: Request):
    user = request.state.user
    if not location_limiter.hit(f"u{user['id']}"):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    data = await parse_body(request, LocationIn)
    if data.demo and not sandbox.demo_tools():
        raise HTTPException(403, tr("Namoyish rejimi o'chirilgan"))
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if b["cleaner_id"] != user["id"]:
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        rules = get_setting(db, "map")
        if not rules["tracking_enabled"]:
            raise HTTPException(403, tr("Joylashuvni kuzatish administrator tomonidan o'chirilgan"))
        if b["status"] not in ACTIVE:
            raise HTTPException(409, tr("Bu holatda joylashuv yuborilmaydi"))
        if not _window_open(b, rules["tracking_window_hours"]):
            raise HTTPException(409, tr("Joylashuvni ish boshlanishiga {n} soat qolganda yuborish mumkin", n=rules["tracking_window_hours"]))
        source = "demo" if data.demo else "gps"
        db.execute("""INSERT INTO booking_locations (booking_id, cleaner_id, lat, lng, accuracy, source, start_lat, start_lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                      ON CONFLICT(booking_id) DO UPDATE SET lat = excluded.lat, lng = excluded.lng, accuracy = excluded.accuracy, source = excluded.source,
                      start_lat = CASE WHEN cleaner_id = excluded.cleaner_id THEN start_lat ELSE excluded.start_lat END,
                      start_lng = CASE WHEN cleaner_id = excluded.cleaner_id THEN start_lng ELSE excluded.start_lng END,
                      cleaner_id = excluded.cleaner_id, updated_at = datetime('now')""",
                   (b["id"], user["id"], data.lat, data.lng, data.accuracy, source, data.lat, data.lng))
        # "Yo'lga chiqdi" hodisasi va xabari har buyurtmada bir marta
        if b["status"] == "accepted" and not db.execute("SELECT 1 FROM booking_events WHERE booking_id = ? AND type = 'on_way' AND actor_id = ?", (b["id"], user["id"])).fetchone():
            add_event(db, b["id"], "on_way", user["id"])
            notify(db, b["customer_id"], "cleaner_on_way", f"/#/customer/bookings/{b['id']}", number=b["id"], cleaner=user["full_name"])
        return ok({"tracking": payload(db, b, user)})


@require("cleaner")
async def stop_location(request: Request):
    user = request.state.user
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if b["cleaner_id"] != user["id"]:
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        forget_location(db, b["id"])
        return ok({"tracking": payload(db, b, user)})


@require("admin")
async def admin_map(request: Request):
    """Boshqaruv xaritasi: faol buyurtmalar, yo'ldagi/ishdagi tozalovchilar va tumanlar bo'yicha yuklama."""
    with get_db() as db:
        raw = rows(db.execute("""SELECT b.*, c.full_name AS customer_name, w.full_name AS cleaner_name FROM bookings b
                                 JOIN users c ON c.id = b.customer_id LEFT JOIN users w ON w.id = b.cleaner_id
                                 WHERE b.status IN ('pending', 'accepted', 'in_progress') ORDER BY b.scheduled_at LIMIT 300"""))
        bookings, cleaners = [], []
        for b in raw:
            point = booking_location(db, b, exact_allowed=True)
            bookings.append({"id": b["id"], "status": b["status"], **point, "service_uz": b["service_name_uz"], "service_ru": b["service_name_ru"], "service_en": b["service_name_en"],
                             "area_id": b["area_id"], "scheduled_at": b["scheduled_at"], "customer": b["customer_name"], "cleaner": b["cleaner_name"]})
            row = _row(db, b)
            if row:
                cleaners.append({"id": b["cleaner_id"], "name": b["cleaner_name"], "lat": row["lat"], "lng": row["lng"], "booking_id": b["id"], "source": row["source"],
                                 "age_s": row["age_s"], "stale": row["age_s"] > geo.STALE_SECONDS, "status": "on_site" if b["status"] == "in_progress" else "on_way",
                                 "eta_min": geo.eta_minutes(geo.distance_m((row["lat"], row["lng"]), (point["lat"], point["lng"])))})
        staff = {r["area_id"]: r["n"] for r in db.execute("""SELECT ca.area_id, COUNT(*) AS n FROM cleaner_areas ca JOIN cleaner_profiles cp ON cp.user_id = ca.user_id
                                                             JOIN users u ON u.id = ca.user_id WHERE cp.status = 'approved' AND cp.is_available = 1 AND u.is_active = 1 AND u.role = 'cleaner'
                                                             GROUP BY ca.area_id""")}
        areas = []
        for a in rows(db.execute("SELECT id, slug, name_uz, name_ru, name_en, lat, lng FROM areas WHERE is_active = 1 ORDER BY sort, id")):
            a["lat"], a["lng"] = geo.area_center(a["slug"], a["lat"], a["lng"])
            mine = [x for x in bookings if x["area_id"] == a["id"]]
            a.update(active=len(mine), waiting=sum(x["status"] == "pending" for x in mine), cleaners=staff.get(a["id"], 0))
            areas.append(a)
        rules = get_setting(db, "map")
    return ok({"bookings": bookings, "cleaners": cleaners, "areas": areas, "tracking_enabled": rules["tracking_enabled"]})


routes = [
    Route("/api/bookings/{id}/tracking", get_tracking, methods=["GET"]),
    Route("/api/bookings/{id}/location", share_location, methods=["POST"]),
    Route("/api/bookings/{id}/location", stop_location, methods=["DELETE"]),
    Route("/api/admin/map", admin_map, methods=["GET"]),
]
