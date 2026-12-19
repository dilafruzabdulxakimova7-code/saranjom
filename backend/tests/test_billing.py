"""To'lovlar tarixi, tozalovchi hisob-kitobi (balans) va administratorning o'tkazmalarni qayd etishi."""
from app.db import get_db

from .conftest import H, add_address, book, make_user
from .test_locations import soon


def done(method: str = "cash"):
    """Yakunlangan buyurtma. Qaytaradi: (mijoz, tozalovchi, buyurtma, tozalovchi foydalanuvchisi)."""
    cust, _ = make_user()
    cl, clu = make_user("cleaner")
    b = book(cust, add_address(cust), payment_method=method).json()["booking"]
    assert cl.post(f"/api/bookings/{b['id']}/accept", headers=H).status_code == 200
    soon(b["id"], 0.2)
    assert cl.post(f"/api/bookings/{b['id']}/start", headers=H).status_code == 200, "ish boshlanmadi"
    assert cl.post(f"/api/bookings/{b['id']}/complete", headers=H, json={}).status_code == 200
    full = cust.get(f"/api/bookings/{b['id']}").json()["booking"]
    with get_db() as db:
        row = db.execute("SELECT commission, cleaner_payout, price_total FROM bookings WHERE id = ?", (b["id"],)).fetchone()
    return cust, cl, {**full, **dict(row)}, clu


def balance(cl):
    return cl.get("/api/cleaner/balance").json()


# ---------------- mijoz ----------------
def test_the_customer_sees_own_payments_and_totals_only():
    cust, _, b, _ = done("test_card")
    other, *_ = done("cash")
    r = cust.get("/api/payments")
    assert r.status_code == 200
    body = r.json()
    assert [(p["booking_id"], p["provider"], p["status"], p["amount"]) for p in body["items"]] == [(b["id"], "test_card", "paid", b["price_total"])]
    assert body["totals"] == {"paid": b["price_total"], "refunded": 0, "due": 0}
    assert other.get("/api/payments").json()["items"][0]["booking_id"] != b["id"]


def test_an_unpaid_cash_order_is_shown_as_due_and_a_cancelled_card_order_as_refunded():
    cust, _ = make_user()
    addr = add_address(cust)
    cash = book(cust, addr, days=2).json()["booking"]
    card = book(cust, addr, days=4, payment_method="test_card").json()["booking"]
    assert cust.post(f"/api/bookings/{card['id']}/cancel", headers=H, json={}).status_code == 200
    totals = cust.get("/api/payments").json()["totals"]
    assert totals["due"] == cash["price_total"]
    assert totals["refunded"] == card["price_total"]


def test_payments_need_the_customer_role():
    cl, _ = make_user("cleaner")
    assert cl.get("/api/payments").status_code == 403


# ---------------- tozalovchi balansi ----------------
def test_a_card_job_means_the_platform_owes_the_cleaner():
    _, cl, b, _ = done("test_card")
    body = balance(cl)
    assert body["balance"] == b["cleaner_payout"]
    assert body["totals"] == {"card_payout": b["cleaner_payout"], "cash_commission": 0, "settled": 0}
    assert [(e["kind"], e["amount"]) for e in body["entries"]] == [("card_earned", b["cleaner_payout"])]


def test_a_cash_job_means_the_cleaner_owes_the_commission():
    _, cl, b, _ = done("cash")
    body = balance(cl)
    assert body["balance"] == -b["commission"]
    assert [(e["kind"], e["amount"]) for e in body["entries"]] == [("cash_commission", -b["commission"])]


def test_the_cleaner_balance_never_reveals_the_customer_price():
    _, cl, b, _ = done("test_card")
    assert str(b["price_total"]) not in cl.get("/api/cleaner/balance").text


def test_only_cleaners_have_a_balance():
    cust, _ = make_user()
    assert cust.get("/api/cleaner/balance").status_code == 403


# ---------------- administrator ----------------
def test_the_admin_records_a_settlement_and_the_balance_drops():
    _, cl, b, clu = done("test_card")
    admin, _ = make_user("admin")
    row = next(c for c in admin.get("/api/admin/payouts").json()["cleaners"] if c["id"] == clu["id"])
    assert row["balance"] == b["cleaner_payout"]

    r = admin.post(f"/api/admin/payouts/{clu['id']}", headers=H, json={"amount": b["cleaner_payout"], "method": "bank", "note": "Payme orqali"})
    assert r.status_code == 201, r.text
    assert balance(cl)["balance"] == 0
    assert balance(cl)["totals"]["settled"] == b["cleaner_payout"]
    assert [e["kind"] for e in balance(cl)["entries"]].count("settlement") == 1
    assert any(n["type"] == "settlement_recorded" for n in cl.get("/api/notifications").json()["items"])
    assert any(x["cleaner_id"] == clu["id"] and x["amount"] == b["cleaner_payout"] for x in admin.get("/api/admin/payouts").json()["settlements"])


def test_commission_paid_in_by_the_cleaner_is_a_negative_amount():
    _, cl, b, clu = done("cash")
    admin, _ = make_user("admin")
    assert admin.post(f"/api/admin/payouts/{clu['id']}", headers=H, json={"amount": -b["commission"], "method": "cash"}).status_code == 201
    assert balance(cl)["balance"] == 0


def test_a_settlement_may_not_overshoot_or_go_the_wrong_way():
    _, cl, b, clu = done("test_card")
    admin, _ = make_user("admin")
    post = lambda amount: admin.post(f"/api/admin/payouts/{clu['id']}", headers=H, json={"amount": amount, "method": "bank"}).status_code
    assert post(b["cleaner_payout"] + 1) == 409
    assert post(-1000) == 409
    assert post(0) == 422
    assert post(b["cleaner_payout"]) == 201
    assert post(1) == 409                      # qoldiq nol: qayta to'lab bo'lmaydi
    assert balance(cl)["balance"] == 0


def test_settlements_are_admin_only_and_audited():
    _, cl, b, clu = done("test_card")
    assert cl.post(f"/api/admin/payouts/{clu['id']}", headers=H, json={"amount": b["cleaner_payout"], "method": "bank"}).status_code == 403
    assert cl.get("/api/admin/payouts").status_code == 403
    admin, _ = make_user("admin")
    admin.post(f"/api/admin/payouts/{clu['id']}", headers=H, json={"amount": b["cleaner_payout"], "method": "bank"})
    assert any(x["action"] == "settlement_recorded" for x in admin.get("/api/admin/audit").json()["items"])


def test_a_customer_is_not_a_payee():
    cust, cu = make_user()
    admin, _ = make_user("admin")
    assert admin.post(f"/api/admin/payouts/{cu['id']}", headers=H, json={"amount": 1000, "method": "bank"}).status_code == 404


def test_the_payout_list_leaves_out_people_with_nothing_to_settle():
    """Arizasi ko'rib chiqilayotgan yoki hali ish qilmagan tozalovchi hisob-kitobda turmaydi."""
    _, _, _, worked = done("cash")
    _, applicant = make_user("cleaner", approved=False)
    _, idle = make_user("cleaner")
    admin, _ = make_user("admin")
    ids = [c["id"] for c in admin.get("/api/admin/payouts").json()["cleaners"]]
    assert worked["id"] in ids
    assert applicant["id"] not in ids and idle["id"] not in ids
