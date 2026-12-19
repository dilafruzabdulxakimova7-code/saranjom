"""Shartnomalar: buyurtma shartnomasi (oferta asosida), bajarilgan ish dalolatnomasi, tozalovchi hamkorlik shartnomasi.
Matnni brauzer foydalanuvchi tilida chizadi; bu yerda faqat hujjatga kiradigan ma'lumot va rozilik qaydi."""
import json

from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.routing import Route

from ..db import get_db, get_setting, one, rows
from ..i18n import tr
from ..schemas import AgreementIn
from ..security import client_ip, require
from ..utils import ok, parse_body, path_int
from .bookings import get_visible, terms_of

COMPANY_KEYS = ("company_name", "company_inn", "company_address", "company_director", "company_bank")


def company(db) -> dict:
    data = get_setting(db, "contracts")
    return {k: data[k] for k in COMPANY_KEYS}


def _person(db, user_id: int | None) -> dict | None:
    if not user_id:
        return None
    u = db.execute("SELECT full_name, phone, email, deleted_at FROM users WHERE id = ?", (user_id,)).fetchone()
    return {"name": u["full_name"], "phone": u["phone"], "email": None if u["deleted_at"] else u["email"]}


def _subject(b: dict) -> dict:
    return {**{f"service_name_{l}": b[f"service_name_{l}"] for l in ("uz", "ru", "en")}, **{f"area_name_{l}": b[f"area_name_{l}"] for l in ("uz", "ru", "en")},
            "street": b["addr_street"], "apartment": b["addr_apartment"], "rooms": b["rooms"], "bathrooms": b["bathrooms"],
            "scheduled_at": b["scheduled_at"], "duration_min": b["duration_min"]}


@require("customer", "admin")                  # tozalovchiga berilmaydi: unda mijoz to'laydigan to'liq narx bor
async def booking_contract(request: Request):
    user = request.state.user
    with get_db() as db:
        b = get_visible(db, path_int(request), user)
        if user["role"] == "customer" and b["customer_id"] != user["id"]:
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        cleaner = _person(db, b["cleaner_id"])
        return ok({"contract": {"number": f"SH-{b['id']:05d}", "booking_id": b["id"], "accepted_at": b["created_at"], "status": b["status"],
                                "company": company(db), "customer": _person(db, b["customer_id"]), "cleaner": {"name": cleaner["name"]} if cleaner else None,
                                **_subject(b), "extras": json.loads(b["extras"] or "[]"), "price_total": b["price_total"], "payment_method": b["payment_method"],
                                "payment_status": b["payment_status"], "terms": terms_of(db, b)}})


@require()
async def booking_act(request: Request):
    user = request.state.user
    with get_db() as db:
        b = get_visible(db, path_int(request), user)
        if user["role"] != "admin" and user["id"] not in (b["customer_id"], b["cleaner_id"]):
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        if b["status"] != "completed":
            raise HTTPException(409, tr("Dalolatnoma ish yakunlangach tayyor bo'ladi"))
        done = db.execute("SELECT MAX(created_at) FROM booking_events WHERE booking_id = ? AND type = 'completed'", (b["id"],)).fetchone()[0]
        tasks = one(db.execute("SELECT COUNT(*) AS total, COUNT(done_at) AS done FROM booking_tasks WHERE booking_id = ?", (b["id"],)))
        own = user["role"] == "cleaner"
        return ok({"act": {"number": f"D-{b['id']:05d}", "booking_id": b["id"], "contract_number": f"SH-{b['id']:05d}", "date": done or b["updated_at"],
                           "confirmed_at": b["confirmed_at"], "company": company(db), "customer": _person(db, b["customer_id"])["name"],
                           "cleaner": _person(db, b["cleaner_id"])["name"] if b["cleaner_id"] else None, **_subject(b), "extras": [] if own else json.loads(b["extras"] or "[]"),
                           "tasks": tasks, "report": b["completion_report"], "amount": b["cleaner_payout"] if own else b["price_total"],
                           "share": own, "payment_method": b["payment_method"]}})


def _partner_state(db, user_id: int) -> dict:
    rules = get_setting(db, "contracts")
    row = one(db.execute("SELECT version, full_name, accepted_at FROM agreements WHERE user_id = ? AND kind = 'cleaner_partner' AND version = ?",
                         (user_id, rules["offer_version"])))
    return {"version": rules["offer_version"], "accepted": row, "required": rules["require_partner_agreement"],
            "commission_percent": get_setting(db, "commission")["bps"] / 100, "company": company(db)}


@require("cleaner")
async def partner(request: Request):
    with get_db() as db:
        return ok(_partner_state(db, request.state.user["id"]))


@require("cleaner")
async def sign_partner(request: Request):
    user = request.state.user
    await parse_body(request, AgreementIn)
    with get_db(immediate=True) as db:
        version = get_setting(db, "contracts")["offer_version"]
        db.execute("INSERT OR IGNORE INTO agreements (user_id, kind, version, full_name, ip) VALUES (?, 'cleaner_partner', ?, ?, ?)",
                   (user["id"], version, user["full_name"], client_ip(request)))
        return ok(_partner_state(db, user["id"]))


@require("admin")
async def admin_agreements(request: Request):
    with get_db() as db:
        version = get_setting(db, "contracts")["offer_version"]
        cleaners = rows(db.execute("""SELECT u.id, u.full_name, u.email, cp.status, a.accepted_at FROM users u
                                      JOIN cleaner_profiles cp ON cp.user_id = u.id
                                      LEFT JOIN agreements a ON a.user_id = u.id AND a.kind = 'cleaner_partner' AND a.version = ?
                                      WHERE u.role = 'cleaner' AND u.deleted_at IS NULL ORDER BY (a.accepted_at IS NULL) DESC, u.full_name""", (version,)))
        return ok({"version": version, "required": get_setting(db, "contracts")["require_partner_agreement"], "company": company(db), "cleaners": cleaners})


routes = [
    Route("/api/bookings/{id}/contract", booking_contract, methods=["GET"]),
    Route("/api/bookings/{id}/act", booking_act, methods=["GET"]),
    Route("/api/agreements/partner", partner, methods=["GET"]),
    Route("/api/agreements/partner", sign_partner, methods=["POST"]),
    Route("/api/admin/agreements", admin_agreements, methods=["GET"]),
]
