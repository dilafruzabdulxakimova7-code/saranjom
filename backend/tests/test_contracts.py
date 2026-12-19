"""Shartnomalar: buyurtma shartnomasi, bajarilgan ish dalolatnomasi, tozalovchi hamkorlik shartnomasi."""
from app.db import get_db

from .conftest import H, add_address, book, make_user
from .test_locations import soon


def admin_client():
    return make_user("admin")[0]


def set_group(admin, group: str, **changes):
    current = admin.get("/api/admin/settings/all").json()["groups"][group]
    r = admin.put(f"/api/admin/settings/{group}", headers=H, json={**current, **changes})
    assert r.status_code == 200, r.text


def accepted_job():
    cust, cu = make_user()
    cl, clu = make_user("cleaner")
    b = book(cust, add_address(cust)).json()["booking"]
    assert cl.post(f"/api/bookings/{b['id']}/accept", headers=H).status_code == 200
    return cust, cl, b, cu, clu


# ---------------- buyurtma shartnomasi ----------------
def test_every_order_has_a_contract_with_the_parties_price_and_terms():
    admin = admin_client()
    set_group(admin, "contracts", company_name="Saranjom MChJ", company_inn="123456789")
    cust, _, b, cu, clu = accepted_job()
    r = cust.get(f"/api/bookings/{b['id']}/contract")
    assert r.status_code == 200, r.text
    c = r.json()["contract"]
    assert c["number"] == f"SH-{b['id']:05d}"
    assert c["company"]["company_name"] == "Saranjom MChJ" and c["company"]["company_inn"] == "123456789"
    assert c["customer"]["name"] == cu["full_name"]
    assert c["cleaner"]["name"] == clu["full_name"]
    assert c["price_total"] == b["price_total"]
    assert set(c["terms"]) == {"free_cancel_hours", "late_refund_percent"}
    assert c["accepted_at"]
    assert admin.get(f"/api/bookings/{b['id']}/contract").status_code == 200


def test_the_contract_is_for_the_customer_and_admin_only():
    _, cl, b, _, _ = accepted_job()
    stranger, _ = make_user()
    assert cl.get(f"/api/bookings/{b['id']}/contract").status_code == 403       # unda mijoz narxi bor
    assert stranger.get(f"/api/bookings/{b['id']}/contract").status_code == 404


def test_terms_are_frozen_when_the_order_is_placed():
    """Administrator qoidani keyin qattiqlashtirsa, eski buyurtmaga eski shartnoma shartlari qo'llanadi."""
    admin = admin_client()
    set_group(admin, "booking", free_cancel_hours=0, late_refund_percent=50)
    try:
        cust, cl, b, _, _ = accepted_job()
        set_group(admin, "booking", free_cancel_hours=168, late_refund_percent=10)
        assert cust.get(f"/api/bookings/{b['id']}/contract").json()["contract"]["terms"] == {"free_cancel_hours": 0, "late_refund_percent": 50}
        r = cust.post(f"/api/bookings/{b['id']}/cancel", headers=H, json={})
        assert r.status_code == 200 and r.json()["late"] is False
    finally:
        set_group(admin, "booking", free_cancel_hours=3, late_refund_percent=50)


def test_the_customer_sees_the_frozen_terms_on_the_booking():
    cust, _, b, _, _ = accepted_job()
    assert set(cust.get(f"/api/bookings/{b['id']}").json()["booking"]["terms"]) == {"free_cancel_hours", "late_refund_percent"}


# ---------------- dalolatnoma ----------------
def test_the_completion_act_appears_only_after_the_work_is_done():
    cust, cl, b, cu, clu = accepted_job()
    assert cust.get(f"/api/bookings/{b['id']}/act").status_code == 409
    soon(b["id"], 0.2)
    cl.post(f"/api/bookings/{b['id']}/start", headers=H)
    cl.post(f"/api/bookings/{b['id']}/complete", headers=H, json={"report": "Hammasi tozalandi"})
    act = cust.get(f"/api/bookings/{b['id']}/act").json()["act"]
    assert act["number"] == f"D-{b['id']:05d}"
    assert act["report"] == "Hammasi tozalandi"
    assert act["customer"] == cu["full_name"] and act["cleaner"] == clu["full_name"]
    assert act["amount"] == b["price_total"] and act["date"]
    assert act["tasks"]["total"] >= act["tasks"]["done"] >= 0


def test_the_cleaners_copy_of_the_act_shows_only_their_share():
    cust, cl, b, _, _ = accepted_job()
    soon(b["id"], 0.2)
    cl.post(f"/api/bookings/{b['id']}/start", headers=H)
    cl.post(f"/api/bookings/{b['id']}/complete", headers=H, json={})
    with get_db() as db:
        payout = db.execute("SELECT cleaner_payout FROM bookings WHERE id = ?", (b["id"],)).fetchone()[0]
    r = cl.get(f"/api/bookings/{b['id']}/act")
    assert r.json()["act"]["amount"] == payout
    assert str(b["price_total"]) not in r.text
    other, _ = make_user("cleaner")
    assert other.get(f"/api/bookings/{b['id']}/act").status_code == 404


# ---------------- hamkorlik shartnomasi ----------------
def test_a_cleaner_accepts_the_partner_agreement_once_per_version():
    cl, clu = make_user("cleaner")
    before = cl.get("/api/agreements/partner").json()
    assert before["accepted"] is None and before["version"] >= 1 and before["commission_percent"] > 0
    assert cl.post("/api/agreements/partner", headers=H, json={"accept": True}).status_code == 200
    assert cl.post("/api/agreements/partner", headers=H, json={"accept": True}).status_code == 200
    after = cl.get("/api/agreements/partner").json()
    assert after["accepted"]["version"] == before["version"] and after["accepted"]["full_name"] == clu["full_name"]
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM agreements WHERE user_id = ?", (clu["id"],)).fetchone()[0] == 1


def test_accepting_needs_an_explicit_yes_and_the_cleaner_role():
    cl, _ = make_user("cleaner")
    cust, _ = make_user()
    assert cl.post("/api/agreements/partner", headers=H, json={"accept": False}).status_code == 422
    assert cust.post("/api/agreements/partner", headers=H, json={"accept": True}).status_code == 403


def test_when_required_a_cleaner_cannot_take_jobs_before_signing():
    admin = admin_client()
    set_group(admin, "contracts", require_partner_agreement=True)
    try:
        cust, _ = make_user()
        cl, _ = make_user("cleaner")
        b = book(cust, add_address(cust)).json()["booking"]
        assert cl.post(f"/api/bookings/{b['id']}/accept", headers=H).status_code == 409
        cl.post("/api/agreements/partner", headers=H, json={"accept": True})
        assert cl.post(f"/api/bookings/{b['id']}/accept", headers=H).status_code == 200
    finally:
        set_group(admin, "contracts", require_partner_agreement=False)


def test_a_new_version_asks_for_a_new_signature():
    admin = admin_client()
    cl, _ = make_user("cleaner")
    cl.post("/api/agreements/partner", headers=H, json={"accept": True})
    version = cl.get("/api/agreements/partner").json()["version"]
    try:
        set_group(admin, "contracts", offer_version=version + 1)
        body = cl.get("/api/agreements/partner").json()
        assert body["version"] == version + 1 and body["accepted"] is None
    finally:
        set_group(admin, "contracts", offer_version=version)


def test_the_admin_sees_who_has_signed():
    admin = admin_client()
    signed, su = make_user("cleaner")
    _, uu = make_user("cleaner")
    signed.post("/api/agreements/partner", headers=H, json={"accept": True})
    rows = {r["id"]: r for r in admin.get("/api/admin/agreements").json()["cleaners"]}
    assert rows[su["id"]]["accepted_at"] and rows[uu["id"]]["accepted_at"] is None
    assert signed.get("/api/admin/agreements").status_code == 403


def test_deleting_the_account_removes_personal_data_from_signatures():
    cl, clu = make_user("cleaner")
    cl.post("/api/agreements/partner", headers=H, json={"accept": True})
    assert cl.post("/api/account/delete", headers=H, json={"password": "Uzun-Parol-2026"}).status_code == 200
    with get_db() as db:
        row = db.execute("SELECT full_name, ip FROM agreements WHERE user_id = ?", (clu["id"],)).fetchone()
    assert row["full_name"] == "" and row["ip"] is None
