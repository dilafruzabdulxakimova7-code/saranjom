"""To'lovlar: mijozning to'lov tarixi, tozalovchi bilan hisob-kitob (balans), administratorning o'tkazma qaydi.

Tizim pul o'tkazmaydi. Naqd pulni tozalovchi mijozdan oladi va platformaga komissiya qarzdor bo'ladi;
onlayn (hozircha sinov) to'lovda platforma tozalovchiga ulushini qarzdor bo'ladi. Haqiqiy o'tkazma tashqarida
qilinadi, administrator uni shu yerda qayd etadi.
"""
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.routing import Route

from ..db import get_db, one, rows
from ..i18n import tr
from ..schemas import SettlementIn
from ..security import require
from ..utils import audit, notify, ok, parse_body, path_int


@require("customer")
async def my_payments(request: Request):
    uid = request.state.user["id"]
    with get_db() as db:
        items = rows(db.execute("""SELECT p.id, p.booking_id, p.provider, p.amount, p.status, p.created_at, b.status AS booking_status,
                                   b.service_name_uz, b.service_name_ru, b.service_name_en FROM payments p JOIN bookings b ON b.id = p.booking_id
                                   WHERE b.customer_id = ? ORDER BY p.id DESC LIMIT 500""", (uid,)))
        totals = one(db.execute("""SELECT COALESCE(SUM(CASE WHEN p.status = 'paid' THEN p.amount END), 0) AS paid,
                                   COALESCE(SUM(CASE WHEN p.status = 'refunded' THEN p.amount END), 0) AS refunded
                                   FROM payments p JOIN bookings b ON b.id = p.booking_id WHERE b.customer_id = ?""", (uid,)))
        totals["due"] = db.execute("SELECT COALESCE(SUM(price_total), 0) FROM bookings WHERE customer_id = ? AND payment_status = 'unpaid' "
                                   "AND status IN ('pending', 'accepted', 'in_progress')", (uid,)).fetchone()[0]
    return ok({"items": items, "totals": totals})


def ledger(db, cleaner_id: int) -> dict:
    """Musbat qoldiq: platforma tozalovchiga qarz; manfiy: tozalovchi platformaga qarz."""
    entries, totals = [], {"card_payout": 0, "cash_commission": 0, "settled": 0}
    for b in db.execute("""SELECT b.id, b.payment_method, b.payment_status, b.commission, b.cleaner_payout,
                           COALESCE((SELECT MAX(e.created_at) FROM booking_events e WHERE e.booking_id = b.id AND e.type = 'completed'), b.updated_at) AS at
                           FROM bookings b WHERE b.cleaner_id = ? AND b.status = 'completed'""", (cleaner_id,)).fetchall():
        if b["payment_method"] == "cash":
            totals["cash_commission"] += b["commission"]
            entries.append({"at": b["at"], "kind": "cash_commission", "amount": -b["commission"], "booking_id": b["id"]})
        elif b["payment_status"] == "paid":
            totals["card_payout"] += b["cleaner_payout"]
            entries.append({"at": b["at"], "kind": "card_earned", "amount": b["cleaner_payout"], "booking_id": b["id"]})
    for s in db.execute("SELECT amount, method, note, created_at FROM settlements WHERE cleaner_id = ?", (cleaner_id,)).fetchall():
        totals["settled"] += s["amount"]
        entries.append({"at": s["created_at"], "kind": "settlement", "amount": -s["amount"], "method": s["method"], "note": s["note"]})
    entries.sort(key=lambda e: (e["at"], e.get("booking_id") or 0), reverse=True)
    return {"balance": totals["card_payout"] - totals["cash_commission"] - totals["settled"], "totals": totals, "entries": entries[:300]}


@require("cleaner")
async def my_balance(request: Request):
    with get_db() as db:
        return ok(ledger(db, request.state.user["id"]))


PAYEES = """SELECT u.id, u.full_name, u.email, u.deleted_at,
  COALESCE((SELECT SUM(cleaner_payout) FROM bookings WHERE cleaner_id = u.id AND status = 'completed' AND payment_method = 'test_card' AND payment_status = 'paid'), 0) AS card_payout,
  COALESCE((SELECT SUM(commission) FROM bookings WHERE cleaner_id = u.id AND status = 'completed' AND payment_method = 'cash'), 0) AS cash_commission,
  COALESCE((SELECT SUM(amount) FROM settlements WHERE cleaner_id = u.id), 0) AS settled,
  (SELECT COUNT(*) FROM bookings WHERE cleaner_id = u.id AND status = 'completed') AS jobs
  FROM users u WHERE (u.role = 'cleaner' OR EXISTS (SELECT 1 FROM bookings WHERE cleaner_id = u.id AND status = 'completed'))"""


@require("admin")
async def payouts(request: Request):
    with get_db() as db:
        cleaners = rows(db.execute(PAYEES + " ORDER BY u.full_name"))
        settlements = rows(db.execute("""SELECT s.id, s.cleaner_id, u.full_name AS cleaner, s.amount, s.method, s.note, s.created_at
                                         FROM settlements s JOIN users u ON u.id = s.cleaner_id ORDER BY s.id DESC LIMIT 100"""))
    for c in cleaners:
        c["balance"] = c["card_payout"] - c["cash_commission"] - c["settled"]
    # ish qilmagan (yoki arizasi ko'rilayotgan) odam ro'yxatni to'ldirmaydi; o'chirilgan hisob faqat qoldig'i bo'lsa qoladi
    cleaners = [c for c in cleaners if (c["balance"] if c.pop("deleted_at") else c["jobs"] or c["balance"] or c["settled"])]
    totals = {"platform_owes": sum(c["balance"] for c in cleaners if c["balance"] > 0), "cleaners_owe": -sum(c["balance"] for c in cleaners if c["balance"] < 0)}
    return ok({"cleaners": cleaners, "settlements": settlements, "totals": totals})


@require("admin")
async def settle(request: Request):
    me = request.state.user
    data = await parse_body(request, SettlementIn)
    uid = path_int(request)
    with get_db(immediate=True) as db:          # qoldiqni tekshirish va yozish bitta tranzaksiyada: ikki marta to'lab bo'lmaydi
        payee = one(db.execute(PAYEES + " AND u.id = ?", (uid,)))
        if not payee:
            raise HTTPException(404, tr("Foydalanuvchi topilmadi"))
        balance = ledger(db, uid)["balance"]
        if data.amount * balance <= 0 or abs(data.amount) > abs(balance):
            raise HTTPException(409, tr("Summa qoldiqdan oshmasligi va uning yo'nalishiga mos bo'lishi kerak"))
        cur = db.execute("INSERT INTO settlements (cleaner_id, amount, method, note, created_by) VALUES (?, ?, ?, ?, ?)",
                         (uid, data.amount, data.method, data.note, me["id"]))
        audit(db, request, "settlement_recorded", "user", uid, amount=data.amount, method=data.method)
        notify(db, uid, "settlement_recorded", "/#/cleaner/payouts", amount=abs(data.amount))
        return ok({"id": cur.lastrowid, "balance": balance - data.amount}, 201)


routes = [
    Route("/api/payments", my_payments, methods=["GET"]),
    Route("/api/cleaner/balance", my_balance, methods=["GET"]),
    Route("/api/admin/payouts", payouts, methods=["GET"]),
    Route("/api/admin/payouts/{id}", settle, methods=["POST"]),
]
