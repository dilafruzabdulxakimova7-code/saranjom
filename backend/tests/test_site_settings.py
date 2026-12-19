"""Administrator sozlamalari: guruhlar, tekshiruv va (eng muhimi) ular haqiqatan ishlashi: qoidalar qo'llanadi, bildirishnomalar o'chadi."""
from datetime import timedelta

import pytest
from starlette.testclient import TestClient

from app import channels, site_settings
from app.config import settings
from app.db import get_db
from app.main import app
from app.utils import fmt_dt, now_local

from .conftest import H, PASSWORD, add_address, book, make_user

JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 64


@pytest.fixture(autouse=True)
def defaults_after_each_test():
    yield
    with get_db() as db:
        for group in site_settings.GROUPS:
            site_settings.reset(db, group)


def admin():
    return make_user("admin")[0]


def groups(a):
    return a.get("/api/admin/settings/all").json()["groups"]


def update(a, group, **changes):
    return a.put(f"/api/admin/settings/{group}", headers=H, json={**groups(a)[group], **changes})


# ---------------- Tuzilma va ochiqlik ----------------
def test_catalog_exposes_only_the_public_parts():
    s = TestClient(app).get("/api/catalog").json()["settings"]
    assert set(s) == {"booking", "contact", "general", "map", "announcement"}
    assert "terms_uz" not in str(s) and "bps" not in str(s) and "admin_application" not in str(s)


def test_all_groups_are_listed_for_the_administrator_only():
    a = admin()
    assert set(groups(a)) == {"general", "contact", "booking", "commission", "cleaners", "notifications", "map", "contracts", "content"}
    assert TestClient(app).get("/api/admin/settings/all").status_code == 401
    customer, _ = make_user()
    assert customer.get("/api/admin/settings/all").status_code == 403
    assert customer.put("/api/admin/settings/booking", headers=H, json={}).status_code == 403


def test_editing_one_group_leaves_the_others_alone():
    a = admin()
    before = groups(a)
    assert update(a, "booking", min_lead_hours=5).status_code == 200
    after = groups(a)
    assert after["booking"]["min_lead_hours"] == 5 and after["contact"] == before["contact"] and after["commission"] == before["commission"]
    assert TestClient(app).get("/api/catalog").json()["settings"]["booking"]["min_lead_hours"] == 5


@pytest.mark.parametrize("group,change", [("booking", {"late_refund_percent": 120}), ("booking", {"work_start": 18, "work_end": 9}), ("booking", {"max_active_bookings": 0}),
                                          ("commission", {"percent": 80}), ("general", {"default_language": "de"}), ("content", {"announcement_kind": "boom"}), ("contact", {"phone": "x" * 99})])
def test_nonsense_is_refused(group, change):
    a = admin()
    assert update(a, group, **change).status_code == 422
    assert a.put(f"/api/admin/settings/{group}", headers=H, json={"yoq_kalit": 1}).status_code == 422
    assert a.put("/api/admin/settings/yoq", headers=H, json={}).status_code == 404


def test_commission_is_edited_as_a_percent_and_stored_exactly():
    a = admin()
    assert update(a, "commission", percent=12.5).status_code == 200
    assert groups(a)["commission"]["percent"] == 12.5
    with get_db() as db:
        assert site_settings.raw(db, "commission")["bps"] == 1250


def test_the_old_flat_endpoint_keeps_working_and_does_not_wipe_new_fields():
    a = admin()
    update(a, "booking", late_refund_percent=80)
    flat = a.get("/api/admin/settings").json()
    assert a.put("/api/admin/settings", headers=H, json=flat).status_code == 200
    assert groups(a)["booking"]["late_refund_percent"] == 80


def test_reset_restores_the_defaults_and_is_logged_without_leaking_text():
    a = admin()
    update(a, "content", terms_uz="Juda maxfiy shartlar matni")
    update(a, "booking", free_cancel_hours=48)
    assert a.post("/api/admin/settings/booking/reset", headers=H).status_code == 200
    assert groups(a)["booking"]["free_cancel_hours"] == 12
    with get_db() as db:
        logs = " ".join(r["details"] or "" for r in db.execute("SELECT details FROM audit_logs WHERE action = 'settings_updated'"))
    assert "terms_uz" in logs and "Juda maxfiy" not in logs                       # nima o'zgargani yoziladi, matn emas


# ---------------- Qoidalar haqiqatan ishlaydi ----------------
def paid_booking(cust, cl, hours_ahead=2):
    settings.PAYMENT_TEST_MODE = True
    bid = book(cust, add_address(cust), days=3, payment_method="test_card").json()["booking"]["id"]
    cl.post(f"/api/bookings/{bid}/accept", headers=H)
    with get_db() as db:
        db.execute("UPDATE bookings SET scheduled_at = ? WHERE id = ?", (fmt_dt(now_local() + timedelta(hours=hours_ahead)), bid))
    return bid


def test_late_cancellation_refund_follows_the_setting():
    a = admin()
    update(a, "booking", late_refund_percent=20)
    cust, _ = make_user()
    cl, _ = make_user("cleaner", areas=(1,))
    bid = paid_booking(cust, cl)
    out = cust.post(f"/api/bookings/{bid}/cancel", headers=H, json={}).json()
    assert out["late"] and out["refunded"] == out["booking"]["price_total"] * 20 // 100


def test_active_booking_limit_follows_the_setting():
    update(admin(), "booking", max_active_bookings=2)
    cust, _ = make_user()
    addr = add_address(cust)
    assert [book(cust, addr, days=2 + i).status_code for i in range(2)] == [201, 201]
    r = book(cust, addr, days=5)
    assert r.status_code == 409 and "2" in r.json()["detail"]


def test_minimum_order_total_is_enforced():
    update(admin(), "booking", min_order_total=9_000_000)
    cust, _ = make_user()
    r = book(cust, add_address(cust))
    assert r.status_code == 422 and "9 000 000" in r.json()["detail"].replace("\u00a0", " ")


def test_signup_can_be_closed_per_role():
    a = admin()
    update(a, "general", allow_customer_signup=False)
    body = {"full_name": "Yangi Odam", "email": "yopiq1@t.uz", "password": PASSWORD, "accept_terms": True}
    assert TestClient(app).post("/api/auth/register", headers=H, json={**body, "role": "customer"}).status_code == 403
    assert TestClient(app).post("/api/auth/register", headers=H, json={**body, "email": "yopiq2@t.uz", "role": "cleaner"}).status_code == 201
    update(a, "general", allow_customer_signup=True, allow_cleaner_signup=False)
    assert TestClient(app).post("/api/auth/register", headers=H, json={**body, "email": "yopiq3@t.uz", "role": "cleaner"}).status_code == 403


def test_maintenance_mode_blocks_new_bookings_and_says_why():
    a = admin()
    update(a, "general", maintenance=True, maintenance_en="Back at six.")
    cust, _ = make_user()
    r = book(cust, add_address(cust))
    assert r.status_code == 503
    general = TestClient(app).get("/api/catalog").json()["settings"]["general"]
    assert general["maintenance"] is True and general["maintenance_en"] == "Back at six."
    assert a.get("/api/admin/settings/all").status_code == 200                        # administrator ishlashda davom etadi
    update(a, "general", maintenance=False)
    assert book(cust, add_address(cust)).status_code == 201


def test_documents_can_be_required_before_approval():
    a = admin()
    update(a, "cleaners", require_documents=True)
    cleaner, user = make_user("cleaner", approved=False)
    assert a.post(f"/api/admin/cleaners/{user['id']}/approve", headers=H).status_code == 409
    for kind in ("id_card", "photo"):
        assert cleaner.put(f"/api/cleaner/documents/{kind}", headers={**H, "content-type": "image/jpeg"}, content=JPEG).status_code == 200
    assert a.post(f"/api/admin/cleaners/{user['id']}/approve", headers=H).status_code == 200


def notifications_for(admin_id, kind):
    with get_db() as db:
        return db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND type = ?", (admin_id, kind)).fetchone()[0]


def test_admin_alerts_can_be_switched_off():
    a, me = make_user("admin")
    update(a, "notifications", admin_application=False)
    make_user("cleaner", approved=False)
    TestClient(app).post("/api/auth/register", headers=H, json={"full_name": "Ariza Beruvchi", "email": "ariza1@t.uz", "password": PASSWORD, "accept_terms": True, "role": "cleaner"})
    assert notifications_for(me["id"], "application_new") == 0
    update(a, "notifications", admin_application=True)
    TestClient(app).post("/api/auth/register", headers=H, json={"full_name": "Ariza Beruvchi", "email": "ariza2@t.uz", "password": PASSWORD, "accept_terms": True, "role": "cleaner"})
    assert notifications_for(me["id"], "application_new") == 1
    update(a, "notifications", admin_contact=False)
    before = notifications_for(me["id"], "contact_new")
    TestClient(app).post("/api/contact", headers=H, json={"name": "Mehmon", "contact": "mehmon@t.uz", "message": "Salom, savolim bor"})
    assert notifications_for(me["id"], "contact_new") == before


# ---------------- Kontent ----------------
def test_announcement_is_public_only_while_switched_on():
    a = admin()
    off = TestClient(app).get("/api/catalog").json()["settings"]["announcement"]
    assert off == {"on": False}
    update(a, "content", announcement_on=True, announcement_kind="warn", announcement_uz="Ertaga texnik ish", announcement_en="Maintenance tomorrow")
    on = TestClient(app).get("/api/catalog").json()["settings"]["announcement"]
    assert on["on"] and on["kind"] == "warn" and on["text_uz"] == "Ertaga texnik ish" and on["text_en"] == "Maintenance tomorrow"


def test_terms_and_privacy_text_is_editable_with_language_fallback():
    a = admin()
    c = TestClient(app)
    assert c.get("/api/public/content?doc=terms&lang=ru").json() == {"text": None}
    update(a, "content", terms_uz="Shartlar (uz)", terms_ru="Условия (ru)", privacy_uz="Maxfiylik (uz)")
    assert c.get("/api/public/content?doc=terms&lang=ru").json()["text"] == "Условия (ru)"
    assert c.get("/api/public/content?doc=terms&lang=en").json()["text"] == "Shartlar (uz)"        # inglizchasi yo'q — o'zbekchasi
    assert c.get("/api/public/content?doc=privacy&lang=en").json()["text"] == "Maxfiylik (uz)"
    assert c.get("/api/public/content?doc=boshqa").status_code == 404


# ---------------- Tizim ----------------
def test_system_status_is_useful_and_never_leaks_secrets():
    a = admin()
    r = a.get("/api/admin/system")
    assert r.status_code == 200
    d = r.json()
    assert {"env", "version", "email", "persistence", "https", "demo_mode", "passkey_host", "db_size_kb", "counts", "uptime_s"} <= set(d)
    assert isinstance(d["email"]["configured"], bool) and d["counts"]["users"] >= 1
    assert settings.SECRET_KEY not in r.text and "service_role" not in r.text.lower()
    assert TestClient(app).get("/api/admin/system").status_code == 401


def test_test_email_goes_to_the_administrators_own_address(monkeypatch):
    a, me = make_user("admin")
    r = a.post("/api/admin/system/test-email", headers=H)
    assert r.status_code == 200 and r.json() == {"sent": False, "configured": False}
    sent = []
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.test")
    monkeypatch.setattr(channels, "send_email", lambda to, subject, body: sent.append(to) or True)
    assert a.post("/api/admin/system/test-email", headers=H).json() == {"sent": True, "configured": True}
    assert sent == [me["email"]]


def test_backup_now_says_plainly_when_persistence_is_off():
    r = admin().post("/api/admin/system/backup", headers=H)
    assert r.status_code == 200 and r.json() == {"enabled": False, "ok": False}
