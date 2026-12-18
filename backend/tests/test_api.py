import re
import threading
from pathlib import Path

from starlette.testclient import TestClient

from app.db import get_db
from app.main import app
from app.pricing import compute_quote
from app.utils import bps_split
from tests.conftest import H, PASSWORD, add_address, book, future, make_user


# ---------- Auth ----------
def test_register_login_logout_me():
    c, u = make_user("customer")
    assert c.get("/api/auth/me").json()["user"]["id"] == u["id"]
    c.post("/api/auth/logout", headers=H)
    assert c.get("/api/auth/me").json()["user"] is None
    # email va telefon bilan kirish
    for ident in (u["email"], u["phone"], u["phone"].replace("+998", "").strip()):
        assert TestClient(app).post("/api/auth/login", headers=H, json={"login": ident, "password": PASSWORD}).status_code == 200


def test_wrong_password_and_unknown_user_same_message():
    c, u = make_user("customer")
    a = TestClient(app).post("/api/auth/login", headers=H, json={"login": u["email"], "password": "xxxxxxxxx"})
    b = TestClient(app).post("/api/auth/login", headers=H, json={"login": "nobody@t.uz", "password": "xxxxxxxxx"})
    assert a.status_code == b.status_code == 401 and a.json() == b.json()


def test_weak_password_rejected_and_admin_not_selfservice():
    r = TestClient(app).post("/api/auth/register", headers=H, json={"full_name": "Weak Pass", "email": "weak@t.uz", "password": "abcdefgh", "accept_terms": True})
    assert r.status_code == 422
    r = TestClient(app).post("/api/auth/register", headers=H, json={"full_name": "Evil Admin", "email": "evil@t.uz", "password": PASSWORD, "role": "admin", "accept_terms": True})
    assert r.status_code == 422


def test_csrf_header_required():
    assert TestClient(app).post("/api/auth/login", json={"login": "a@b.uz", "password": "x"}).status_code == 403


def test_duplicate_email_and_phone():
    c, u = make_user("customer")
    r = TestClient(app).post("/api/auth/register", headers=H, json={"full_name": "Dup Email", "email": u["email"].upper(), "password": PASSWORD, "accept_terms": True})
    assert r.status_code == 409
    r = TestClient(app).post("/api/auth/register", headers=H, json={"full_name": "Dup Phone", "email": "dup2@t.uz", "phone": u["phone"], "password": PASSWORD, "accept_terms": True})
    assert r.status_code == 409


def test_password_reset_flow():
    c, u = make_user("customer")
    anon = TestClient(app)
    r = anon.post("/api/auth/forgot", headers=H, json={"email": u["email"]})
    assert r.status_code == 200
    code = r.json()["dev_code"]
    assert anon.post("/api/auth/reset", headers=H, json={"email": u["email"], "code": "000000" if code != "000000" else "111111", "password": "Yangi-Parol-2026"}).status_code == 400
    assert anon.post("/api/auth/reset", headers=H, json={"email": u["email"], "code": code, "password": "Yangi-Parol-2026"}).status_code == 200
    assert anon.post("/api/auth/login", headers=H, json={"login": u["email"], "password": "Yangi-Parol-2026"}).status_code == 200
    assert c.get("/api/auth/me").json()["user"] is None            # eski sessiya yopildi
    # kod bir martalik
    assert anon.post("/api/auth/reset", headers=H, json={"email": u["email"], "code": code, "password": "Boshqa-Parol-2026"}).status_code == 400


def test_forgot_unknown_email_same_shape():
    r = TestClient(app).post("/api/auth/forgot", headers=H, json={"email": "yoq@t.uz"})
    assert r.status_code == 200 and "dev_code" not in r.json()


def test_blocked_user_loses_session():
    admin, _ = make_user("admin")
    c, u = make_user("customer")
    assert admin.post(f"/api/admin/users/{u['id']}/block", headers=H, json={"blocked": True, "reason": "spam"}).status_code == 200
    assert c.get("/api/auth/me").json()["user"] is None
    assert TestClient(app).post("/api/auth/login", headers=H, json={"login": u["email"], "password": PASSWORD}).status_code == 403


def test_delete_account_anonymizes_and_frees_email():
    c, u = make_user("customer")
    assert c.post("/api/account/delete", headers=H, json={"password": PASSWORD}).status_code == 200
    r = TestClient(app).post("/api/auth/register", headers=H, json={"full_name": "Qayta Yangi", "email": u["email"], "password": PASSWORD, "accept_terms": True})
    assert r.status_code == 201


# ---------- Narx ----------
def test_quote_formula_matches_endpoint():
    c = TestClient(app)
    cat = c.get("/api/catalog").json()
    svc = cat["services"][1]
    area = next(a for a in cat["areas"] if a["surcharge"] > 0)
    extras = cat["extras"][:2]
    r = c.post("/api/quote", headers=H, json={"service_id": svc["id"], "area_id": area["id"], "rooms": 3, "bathrooms": 2, "extras": [e["slug"] for e in extras]})
    expected = svc["base_price"] + 3 * svc["price_per_room"] + 2 * svc["price_per_bathroom"] + sum(e["price"] for e in extras) + area["surcharge"]
    assert r.status_code == 200 and r.json()["total"] == expected
    assert r.json()["duration_min"] % 15 == 0


def test_quote_rejects_bad_input():
    c = TestClient(app)
    assert c.post("/api/quote", headers=H, json={"service_id": 1, "area_id": 1, "rooms": 0, "bathrooms": 1}).status_code == 422
    assert c.post("/api/quote", headers=H, json={"service_id": 999, "area_id": 1, "rooms": 1, "bathrooms": 1}).status_code == 422
    assert c.post("/api/quote", headers=H, json={"service_id": 1, "area_id": 1, "rooms": 1, "bathrooms": 1, "extras": ["yoq"]}).status_code == 422


def test_commission_split_exact():
    for total in (1, 99999, 123456, 1_000_000):
        for bps in (0, 1, 2000, 3333, 10000):
            c, p = bps_split(total, bps)
            assert c + p == total and c >= 0 and p >= 0


# ---------- Buyurtma ----------
def test_booking_lifecycle_and_privacy():
    cust, cu = make_user("customer")
    cl, clu = make_user("cleaner")
    other, ou = make_user("customer")
    addr = add_address(cust, 1)
    r = book(cust, addr, days=2, hour=10)
    assert r.status_code == 201, r.text
    b = r.json()["booking"]
    assert b["status"] == "pending" and b["price_total"] > 0
    bid = b["id"]
    # boshqa mijoz ko'ra olmaydi
    assert other.get(f"/api/bookings/{bid}").status_code == 404
    # tozalovchi taklifni ko'radi, lekin manzil va mijozni emas
    offers = cl.get("/api/cleaner/offers").json()["items"]
    mine = next(o for o in offers if o["id"] == bid)
    assert "address" not in mine and "customer" not in mine and "note" not in mine
    assert cl.get(f"/api/bookings/{bid}").json()["booking"].get("address") is None
    # qabul qilgach manzil va mijoz ochiladi
    assert cl.post(f"/api/bookings/{bid}/accept", headers=H).status_code == 200
    full = cl.get(f"/api/bookings/{bid}").json()["booking"]
    assert full["address"]["street"] and full["customer"]["full_name"]
    assert "price_total" not in full and full["cleaner_payout"] > 0
    # boshlash vaqti hali kelmagan (2 kundan keyin)
    assert cl.post(f"/api/bookings/{bid}/start", headers=H).status_code == 409
    with get_db() as db:     # vaqtni hozirga ko'chiramiz
        from app.utils import fmt_dt, now_local
        db.execute("UPDATE bookings SET scheduled_at = ?, ends_at = ? WHERE id = ?", (fmt_dt(now_local()), fmt_dt(now_local()), bid))
    assert cl.post(f"/api/bookings/{bid}/start", headers=H).status_code == 200
    assert cl.post(f"/api/bookings/{bid}/complete", headers=H, json={"report": "Tayyor"}).status_code == 200
    done = cust.get(f"/api/bookings/{bid}").json()["booking"]
    assert done["status"] == "completed" and done["payment_status"] == "paid"
    # sharh: faqat bir marta, faqat mijoz
    assert cl.post(f"/api/bookings/{bid}/review", headers=H, json={"rating": 5}).status_code == 403
    assert other.post(f"/api/bookings/{bid}/review", headers=H, json={"rating": 5}).status_code == 404
    assert cust.post(f"/api/bookings/{bid}/review", headers=H, json={"rating": 5, "comment": "Zo'r", "publish_ok": True}).status_code == 201
    assert cust.post(f"/api/bookings/{bid}/review", headers=H, json={"rating": 1}).status_code == 409


def test_review_requires_completed():
    cust, _ = make_user("customer")
    addr = add_address(cust)
    bid = book(cust, addr).json()["booking"]["id"]
    assert cust.post(f"/api/bookings/{bid}/review", headers=H, json={"rating": 5}).status_code == 409


def test_price_mismatch_and_schedule_rules():
    cust, _ = make_user("customer")
    addr = add_address(cust)
    assert book(cust, addr, expected_total=1).status_code == 409
    date, _t = future(2)
    assert cust.post("/api/bookings", headers=H, json={"service_id": 1, "address_id": addr, "rooms": 2, "bathrooms": 1, "date": date, "time": "03:00"}).status_code == 422
    assert cust.post("/api/bookings", headers=H, json={"service_id": 1, "address_id": addr, "rooms": 2, "bathrooms": 1, "date": date, "time": "10:15"}).status_code == 422
    assert cust.post("/api/bookings", headers=H, json={"service_id": 1, "address_id": addr, "rooms": 2, "bathrooms": 1, "date": "2020-01-01", "time": "10:00"}).status_code == 422
    assert book(cust, addr, days=400).status_code == 422


def test_cannot_use_foreign_address():
    a, _ = make_user("customer")
    b, _ = make_user("customer")
    addr_b = add_address(b)
    assert book(a, addr_b).status_code == 422


def test_idempotent_booking():
    cust, _ = make_user("customer")
    addr = add_address(cust)
    k = "idem-key-123456"
    r1 = book(cust, addr, idempotency_key=k)
    r2 = book(cust, addr, idempotency_key=k)
    assert r1.status_code == 201 and r2.status_code == 200 and r2.json()["duplicate"]
    assert r1.json()["booking"]["id"] == r2.json()["booking"]["id"]


def test_only_customers_book_and_cleaner_cannot_see_admin_api():
    cl, _ = make_user("cleaner")
    assert cl.post("/api/bookings", headers=H, json={}).status_code == 403
    assert cl.get("/api/admin/dashboard").status_code == 403
    assert TestClient(app).get("/api/admin/dashboard").status_code == 401


def test_double_accept_race_only_one_wins():
    cust, _ = make_user("customer")
    addr = add_address(cust, 1)
    bid = book(cust, addr, days=3, hour=12).json()["booking"]["id"]
    cleaners = [make_user("cleaner", areas=(1,))[0] for _ in range(6)]
    results = []

    def go(c):
        results.append(c.post(f"/api/bookings/{bid}/accept", headers=H).status_code)

    ts = [threading.Thread(target=go, args=(c,)) for c in cleaners]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert results.count(200) == 1 and all(r in (404, 409) for r in results if r != 200) and len(results) == 6
    with get_db() as db:
        assert db.execute("SELECT status FROM bookings WHERE id = ?", (bid,)).fetchone()[0] == "accepted"


def test_cleaner_time_conflict_and_area():
    cust, _ = make_user("customer")
    addr = add_address(cust, 1)
    b1 = book(cust, addr, days=3, hour=10).json()["booking"]["id"]
    b2 = book(cust, addr, days=3, hour=11).json()["booking"]["id"]     # 10:00 ish ~2 soat -> 11:00 bilan kesishadi
    cl, _ = make_user("cleaner", areas=(1,))
    far, _ = make_user("cleaner", areas=(5,))
    assert cl.post(f"/api/bookings/{b1}/accept", headers=H).status_code == 200
    assert cl.post(f"/api/bookings/{b2}/accept", headers=H).status_code == 409
    assert far.post(f"/api/bookings/{b2}/accept", headers=H).status_code == 404      # boshqa hudud
    pending, _ = make_user("cleaner", approved=False, areas=(1,))
    assert pending.post(f"/api/bookings/{b2}/accept", headers=H).status_code == 403


def test_cancel_rules_and_refund():
    from app.config import settings
    settings.PAYMENT_TEST_MODE = True
    cust, _ = make_user("customer")
    addr = add_address(cust)
    r = book(cust, addr, days=5, payment_method="test_card")
    assert r.status_code == 201 and r.json()["booking"]["payment_status"] == "paid"
    bid = r.json()["booking"]["id"]
    out = cust.post(f"/api/bookings/{bid}/cancel", headers=H, json={"reason": "kerak emas"}).json()
    assert out["refunded"] == out["booking"]["price_total"] and out["booking"]["payment_status"] == "refunded"
    assert cust.post(f"/api/bookings/{bid}/cancel", headers=H, json={}).status_code == 409   # ikkinchi marta


def test_late_cancel_half_refund():
    from app.config import settings
    from app.utils import fmt_dt, now_local
    from datetime import timedelta
    settings.PAYMENT_TEST_MODE = True
    cust, _ = make_user("customer")
    cl, _ = make_user("cleaner", areas=(1,))
    addr = add_address(cust, 1)
    bid = book(cust, addr, days=3, payment_method="test_card").json()["booking"]["id"]
    cl.post(f"/api/bookings/{bid}/accept", headers=H)
    with get_db() as db:
        db.execute("UPDATE bookings SET scheduled_at = ? WHERE id = ?", (fmt_dt(now_local() + timedelta(hours=2)), bid))
    out = cust.post(f"/api/bookings/{bid}/cancel", headers=H, json={}).json()
    assert out["late"] and out["refunded"] == out["booking"]["price_total"] // 2


def test_test_card_disabled_in_production_mode():
    from app.config import settings
    settings.PAYMENT_TEST_MODE = False
    cust, _ = make_user("customer")
    addr = add_address(cust)
    assert book(cust, addr, payment_method="test_card").status_code == 400
    settings.PAYMENT_TEST_MODE = True


def test_release_and_reassign_by_admin():
    admin, _ = make_user("admin")
    cust, _ = make_user("customer")
    c1, u1 = make_user("cleaner", areas=(1,))
    c2, u2 = make_user("cleaner", areas=(1,))
    addr = add_address(cust, 1)
    bid = book(cust, addr, days=4).json()["booking"]["id"]
    assert c1.post(f"/api/bookings/{bid}/accept", headers=H).status_code == 200
    assert c1.post(f"/api/bookings/{bid}/release", headers=H).status_code == 200
    assert c2.post(f"/api/bookings/{bid}/accept", headers=H).status_code == 200
    r = admin.post(f"/api/bookings/{bid}/assign", headers=H, json={"cleaner_id": u1["id"]})
    assert r.status_code == 200 and r.json()["booking"]["cleaner_id"] == u1["id"]
    assert c2.get(f"/api/bookings/{bid}").status_code == 404                # eski tozalovchi endi ko'rmaydi
    assert cust.post(f"/api/bookings/{bid}/assign", headers=H, json={"cleaner_id": u1["id"]}).status_code == 403


# ---------- Chat ----------
def test_chat_access_and_idempotency():
    cust, cu = make_user("customer")
    cl, clu = make_user("cleaner", areas=(1,))
    stranger, _ = make_user("customer")
    admin, _ = make_user("admin")
    addr = add_address(cust, 1)
    bid = book(cust, addr, days=3).json()["booking"]["id"]
    assert cust.post(f"/api/bookings/{bid}/messages", headers=H, json={"body": "salom"}).status_code == 409   # tozalovchi yo'q
    cl.post(f"/api/bookings/{bid}/accept", headers=H)
    r1 = cust.post(f"/api/bookings/{bid}/messages", headers=H, json={"body": "Salom", "client_id": "cid-12345678"})
    r2 = cust.post(f"/api/bookings/{bid}/messages", headers=H, json={"body": "Salom", "client_id": "cid-12345678"})
    assert r1.status_code == 201 and r2.json()["duplicate"] and r1.json()["id"] == r2.json()["id"]
    msgs = cl.get(f"/api/bookings/{bid}/messages").json()["items"]
    assert len(msgs) == 1 and not msgs[0]["mine"]
    assert stranger.get(f"/api/bookings/{bid}/messages").status_code == 404
    assert stranger.post(f"/api/bookings/{bid}/messages", headers=H, json={"body": "x"}).status_code == 404
    assert admin.get(f"/api/bookings/{bid}/messages").status_code == 200
    chats = cl.get("/api/chats").json()["items"]
    assert any(c["booking_id"] == bid and c["unread"] == 0 for c in chats)


# ---------- Tozalovchi ariza, admin ----------
def test_cleaner_application_flow():
    admin, _ = make_user("admin")
    cl, u = make_user("cleaner", approved=False)
    assert cl.get("/api/cleaner/offers").status_code == 403
    assert cl.patch("/api/cleaner/profile", headers=H, json={"bio": "Tajribam bor", "experience_years": 3, "area_ids": [1, 2]}).status_code == 200
    assert admin.post(f"/api/admin/cleaners/{u['id']}/approve", headers=H).status_code == 200
    assert cl.get("/api/cleaner/offers").status_code == 200
    me = cl.get("/api/auth/me").json()["user"]
    assert me["cleaner"]["status"] == "approved" and me["cleaner"]["areas"] == [1, 2]
    assert any(n["type"] == "application_approved" for n in cl.get("/api/notifications").json()["items"])


def test_admin_catalog_and_commission_snapshot():
    admin, _ = make_user("admin")
    cust, _ = make_user("customer")
    addr = add_address(cust)
    before = book(cust, addr).json()["booking"]
    s = admin.get("/api/admin/settings").json()
    s["commission_percent"] = 30
    assert admin.put("/api/admin/settings", headers=H, json=s).status_code == 200
    after = book(cust, addr, days=3).json()["booking"]
    with get_db() as db:
        rows_ = {r["id"]: r for r in db.execute("SELECT id, commission_bps, commission, price_total FROM bookings WHERE id IN (?, ?)", (before["id"], after["id"]))}
    assert rows_[before["id"]]["commission_bps"] == 2000 and rows_[after["id"]]["commission_bps"] == 3000
    s["commission_percent"] = 20
    admin.put("/api/admin/settings", headers=H, json=s)
    # narx o'zgarsa eski buyurtma o'zgarmaydi
    svc = next(x for x in admin.get("/api/admin/services").json()["items"] if x["id"] == 1)
    svc["base_price"] += 50000
    assert admin.put("/api/admin/services/1", headers=H, json={k: svc[k] for k in svc if k not in ("id", "sort")} | {"is_active": bool(svc["is_active"])}).status_code == 200
    with get_db() as db:
        assert db.execute("SELECT price_total FROM bookings WHERE id = ?", (before["id"],)).fetchone()[0] == before["price_total"]
    svc["base_price"] -= 50000
    admin.put("/api/admin/services/1", headers=H, json={k: svc[k] for k in svc if k not in ("id", "sort")} | {"is_active": bool(svc["is_active"])})


def test_admin_dashboard_and_users():
    admin, _ = make_user("admin")
    d = admin.get("/api/admin/dashboard").json()
    assert len(d["daily"]) == 14 and "revenue" in d["totals"]
    assert admin.get("/api/admin/users?role=cleaner&q=Test").status_code == 200
    me_id = admin.get("/api/auth/me").json()["user"]["id"]
    assert admin.post(f"/api/admin/users/{me_id}/block", headers=H, json={"blocked": True, "reason": "x"}).status_code == 409


def test_complaint_flow():
    admin, _ = make_user("admin")
    cust, _ = make_user("customer")
    addr = add_address(cust)
    bid = book(cust, addr).json()["booking"]["id"]
    assert cust.post(f"/api/bookings/{bid}/complaint", headers=H, json={"reason": "qisqa"}).status_code == 422
    r = cust.post(f"/api/bookings/{bid}/complaint", headers=H, json={"reason": "Tozalovchi kelmadi va javob bermadi"})
    assert r.status_code == 201
    assert cust.post(f"/api/bookings/{bid}/complaint", headers=H, json={"reason": "Yana bir shikoyat matni bor"}).status_code == 409
    cid = r.json()["id"]
    assert admin.post(f"/api/admin/complaints/{cid}", headers=H, json={"status": "resolved"}).status_code == 422
    assert admin.post(f"/api/admin/complaints/{cid}", headers=H, json={"status": "resolved", "resolution": "Hal qilindi"}).status_code == 200


def test_expire_stale_bookings():
    from app.housekeeping import expire_stale
    from app.utils import fmt_dt, now_local
    from datetime import timedelta
    cust, _ = make_user("customer")
    addr = add_address(cust)
    bid = book(cust, addr).json()["booking"]["id"]
    with get_db() as db:
        db.execute("UPDATE bookings SET scheduled_at = ? WHERE id = ?", (fmt_dt(now_local() - timedelta(hours=1)), bid))
    assert expire_stale() >= 1
    b = cust.get(f"/api/bookings/{bid}").json()["booking"]
    assert b["status"] == "cancelled" and b["cancelled_by"] == "system"


def test_public_endpoints_hide_private_data():
    c = TestClient(app)
    cat = c.get("/api/catalog")
    assert cat.status_code == 200 and cat.json()["services"] and "commission" not in cat.json()["settings"]
    for it in c.get("/api/public/cleaners").json()["items"]:
        assert set(it) <= {"name", "experience_years", "bio", "rating", "rating_count", "completed", "level"}
    assert c.post("/api/contact", headers=H, json={"name": "Ali", "contact": "+998901112233", "message": "Narx haqida savol"}).status_code == 201


def test_sessions_listing_and_revoke():
    c, u = make_user("customer")
    c2 = TestClient(app)
    c2.post("/api/auth/login", headers=H, json={"login": u["email"], "password": PASSWORD})
    items = c.get("/api/account/sessions").json()["items"]
    assert len(items) == 2 and sum(i["current"] for i in items) == 1
    other = next(i for i in items if not i["current"])
    assert c.delete(f"/api/account/sessions/{other['id']}", headers=H).status_code == 200
    assert c2.get("/api/auth/me").json()["user"] is None


def test_security_headers_and_static():
    c = TestClient(app)
    r = c.get("/api/health")
    assert r.headers["x-frame-options"] == "DENY" and "default-src 'self'" in r.headers["content-security-policy"]
    assert r.headers["cache-control"] == "no-store"
    assert c.get("/").status_code == 200


def test_russian_server_messages_cover_all_literals():
    """Barcha tr("...") matnlari ruscha lug'atda bo'lishi shart."""
    from app.messages_ru import RU
    src = Path(__file__).resolve().parent.parent / "app"
    missing = set()
    for f in src.rglob("*.py"):
        text = f.read_text(encoding="utf-8")
        for m in re.finditer(r'tr\(\s*"((?:[^"\\]|\\.)*)"', text):
            key = m.group(1).replace('\\"', '"')
            if key not in RU:
                missing.add(key)
        for m in re.finditer(r'(?:BAD_LOGIN|SCHEDULE_ERRORS)\s*=\s*"([^"]+)"', text):
            if m.group(1) not in RU:
                missing.add(m.group(1))
    from app.routes.bookings import SCHEDULE_ERRORS
    missing |= {v for v in SCHEDULE_ERRORS.values() if v not in RU}
    assert not missing, sorted(missing)


def test_ru_language_applied_to_errors():
    c = TestClient(app)
    r = c.post("/api/auth/login", headers={**H, "Accept-Language": "ru"}, json={"login": "yoq@t.uz", "password": "xxxxxxxx"})
    assert r.status_code == 401 and "Неверный" in r.json()["detail"]
    r = c.post("/api/auth/login", headers=H, json={"login": "yoq@t.uz", "password": "xxxxxxxx"})
    assert "noto'g'ri" in r.json()["detail"]
