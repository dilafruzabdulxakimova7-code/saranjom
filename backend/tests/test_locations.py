"""Joylashuv: manzil nuqtasi, tozalovchining jonli joylashuvi, maxfiylik, kuzatuvni o'chirish va admin xaritasi."""
from datetime import timedelta

from starlette.testclient import TestClient

from app.db import get_db
from app.main import app
from app.utils import fmt_dt, now_local

from .conftest import H, add_address, book, make_user

HOME = (41.2995, 69.2401)         # Chilonzor yaqinida
START = (41.3201, 69.2602)        # tozalovchi shu yerdan yo'lga chiqadi


def addr_with_point(c, point=HOME, area_id=1):
    r = c.post("/api/addresses", headers=H, json={"label": "Uy", "area_id": area_id, "street": "Test ko'chasi 1", "lat": point[0], "lng": point[1]})
    assert r.status_code == 201, r.text
    return r.json()["item"]["id"]


def soon(bid: int, hours: float = 1.0) -> None:
    """Buyurtmani yaqin vaqtga suradi (tarmoq qoidasi kamida 3 soat oldin buyurtma berishni talab qiladi, shuning uchun to'g'ridan-to'g'ri bazada)."""
    start = now_local() + timedelta(hours=hours)
    with get_db() as db:
        db.execute("UPDATE bookings SET scheduled_at = ?, ends_at = ? WHERE id = ?", (fmt_dt(start), fmt_dt(start + timedelta(hours=2)), bid))


def job(point=HOME, hours=1.0, area_id=1, accept=True):
    """Mijoz buyurtma beradi, tozalovchi qabul qiladi. Qaytaradi: (mijoz, tozalovchi, buyurtma raqami, mijoz foydalanuvchisi, tozalovchi foydalanuvchisi)."""
    cust, cu = make_user()
    cl, clu = make_user("cleaner")
    bid = book(cust, addr_with_point(cust, point, area_id) if point else add_address(cust, area_id), days=2).json()["booking"]["id"]
    if accept:
        assert cl.post(f"/api/bookings/{bid}/accept", headers=H).status_code == 200
    soon(bid, hours)
    return cust, cl, bid, cu, clu


def push(cl, bid, point=START, **extra):
    return cl.post(f"/api/bookings/{bid}/location", headers=H, json={"lat": point[0], "lng": point[1], **extra})


def set_map(**changes):
    admin, _ = make_user("admin")
    current = admin.get("/api/admin/settings/all").json()["groups"]["map"]
    assert admin.put("/api/admin/settings/map", headers=H, json={**current, **changes}).status_code == 200


# ---------------- tuman markazlari va manzil nuqtasi ----------------
def test_every_area_has_a_center_inside_tashkent():
    areas = TestClient(app).get("/api/catalog").json()["areas"]
    assert len(areas) >= 12
    for a in areas:
        assert 41.1 < a["lat"] < 41.5 and 69.0 < a["lng"] < 69.5, a


def test_an_address_point_is_saved_and_validated():
    c, _ = make_user()
    aid = addr_with_point(c)
    saved = next(a for a in c.get("/api/addresses").json()["items"] if a["id"] == aid)
    assert (saved["lat"], saved["lng"]) == HOME
    bad = {"label": "Uy", "area_id": 1, "street": "Test ko'chasi 1"}
    assert c.post("/api/addresses", headers=H, json={**bad, "lat": 41.3}).status_code == 422                       # juft emas
    assert c.post("/api/addresses", headers=H, json={**bad, "lat": 0, "lng": 0}).status_code == 422                # O'zbekistondan tashqari
    assert c.post("/api/addresses", headers=H, json={**bad, "lat": 95, "lng": 69.2}).status_code == 422
    assert c.put(f"/api/addresses/{aid}", headers=H, json={**bad, "lat": 41.31, "lng": 69.28}).status_code == 200
    assert next(a for a in c.get("/api/addresses").json()["items"] if a["id"] == aid)["lat"] == 41.31


def test_a_booking_keeps_the_pin_or_falls_back_to_the_area_center():
    cust, _ = make_user()
    exact = book(cust, addr_with_point(cust), days=2).json()["booking"]
    assert exact["location"] == {"lat": HOME[0], "lng": HOME[1], "exact": True}
    plain = book(cust, add_address(cust, 3), days=3).json()["booking"]
    assert plain["location"]["exact"] is False and 41.1 < plain["location"]["lat"] < 41.5


def test_offers_show_only_the_district_never_the_exact_point():
    cust, _ = make_user()
    cl, _ = make_user("cleaner")
    bid = book(cust, addr_with_point(cust), days=2).json()["booking"]["id"]
    offer = next(o for o in cl.get("/api/cleaner/offers").json()["items"] if o["id"] == bid)
    assert offer["location"]["exact"] is False
    assert (offer["location"]["lat"], offer["location"]["lng"]) != HOME
    assert str(HOME[0]) not in cl.get("/api/cleaner/offers").text


# ---------------- jonli joylashuv ----------------
def test_the_cleaner_shares_a_position_and_the_customer_follows_it():
    cust, cl, bid, cu, clu = job()
    assert push(cl, bid, accuracy=12).status_code == 200
    t = cust.get(f"/api/bookings/{bid}/tracking").json()["tracking"]
    assert t["enabled"] and t["status"] == "on_way"
    assert (t["location"]["lat"], t["location"]["lng"]) == START and t["location"]["stale"] is False
    assert t["destination"] == {"lat": HOME[0], "lng": HOME[1], "exact": True}
    assert 1500 < t["distance_m"] < 4500 and t["eta_min"] >= 1
    events = [e["type"] for e in cust.get(f"/api/bookings/{bid}").json()["booking"]["events"]]
    assert events.count("on_way") == 1
    push(cl, bid, (START[0] - 0.002, START[1] - 0.002))                                   # ikkinchi nuqta yangi hodisa yaratmaydi
    assert [e["type"] for e in cust.get(f"/api/bookings/{bid}").json()["booking"]["events"]].count("on_way") == 1
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND type = 'cleaner_on_way'", (cu["id"],)).fetchone()[0] == 1


def test_only_the_assigned_cleaner_may_share_and_only_the_parties_may_watch():
    cust, cl, bid, *_ = job()
    other, _ = make_user("cleaner")
    stranger, _ = make_user()
    assert push(other, bid).status_code == 404
    assert cust.post(f"/api/bookings/{bid}/location", headers=H, json={"lat": START[0], "lng": START[1]}).status_code == 403
    assert push(cl, bid).status_code == 200
    assert stranger.get(f"/api/bookings/{bid}/tracking").status_code == 404
    assert other.get(f"/api/bookings/{bid}/tracking").status_code == 404
    assert TestClient(app).get(f"/api/bookings/{bid}/tracking").status_code == 401


def test_sharing_needs_an_accepted_job_close_to_its_start():
    cust, cl, bid, *_ = job(accept=False)
    assert push(cl, bid).status_code in (403, 404, 409)                                   # hali qabul qilinmagan
    cust2, cl2, bid2, *_ = job(hours=30)                                                  # boshlanishigacha 30 soat
    assert push(cl2, bid2).status_code == 409


def test_garbage_points_are_refused():
    cust, cl, bid, *_ = job()
    assert push(cl, bid, (0, 0)).status_code == 422
    assert push(cl, bid, (91, 69.2)).status_code == 422
    assert cl.post(f"/api/bookings/{bid}/location", headers=H, json={"lat": "x", "lng": 69.2}).status_code == 422
    assert cust.get(f"/api/bookings/{bid}/tracking").json()["tracking"]["location"] is None


def test_stopping_completing_or_cancelling_removes_the_position():
    cust, cl, bid, *_ = job()
    push(cl, bid)
    assert cl.delete(f"/api/bookings/{bid}/location", headers=H).status_code == 200
    assert cust.get(f"/api/bookings/{bid}/tracking").json()["tracking"]["location"] is None
    push(cl, bid)
    assert cl.post(f"/api/bookings/{bid}/start", headers=H).status_code == 200
    assert cl.post(f"/api/bookings/{bid}/complete", headers=H, json={}).status_code == 200
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM booking_locations WHERE booking_id = ?", (bid,)).fetchone()[0] == 0
    cust2, cl2, bid2, *_ = job()
    push(cl2, bid2)
    assert cust2.post(f"/api/bookings/{bid2}/cancel", headers=H, json={}).status_code == 200
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM booking_locations WHERE booking_id = ?", (bid2,)).fetchone()[0] == 0


def test_a_cleaner_who_gives_the_job_back_stops_being_tracked():
    cust, cl, bid, *_ = job(hours=30)
    with get_db() as db:
        db.execute("INSERT INTO booking_locations (booking_id, cleaner_id, lat, lng) SELECT id, cleaner_id, ?, ? FROM bookings WHERE id = ?", (*START, bid))
    assert cl.post(f"/api/bookings/{bid}/release", headers=H).status_code == 200
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM booking_locations WHERE booking_id = ?", (bid,)).fetchone()[0] == 0


def test_an_old_position_is_marked_stale():
    cust, cl, bid, *_ = job()
    push(cl, bid)
    with get_db() as db:
        db.execute("UPDATE booking_locations SET updated_at = datetime('now', '-20 minutes') WHERE booking_id = ?", (bid,))
    loc = cust.get(f"/api/bookings/{bid}/tracking").json()["tracking"]["location"]
    assert loc["stale"] is True and loc["age_s"] >= 1000


def test_the_administrator_can_switch_tracking_off_for_everyone():
    cust, cl, bid, *_ = job()
    set_map(tracking_enabled=False)
    try:
        assert push(cl, bid).status_code == 403
        assert cust.get(f"/api/bookings/{bid}/tracking").json()["tracking"]["enabled"] is False
    finally:
        set_map(tracking_enabled=True)
    assert push(cl, bid).status_code == 200


def test_the_sharing_window_follows_the_setting():
    cust, cl, bid, *_ = job(hours=5)
    assert push(cl, bid).status_code == 409                                               # standart oyna 3 soat
    set_map(tracking_window_hours=6)
    try:
        assert push(cl, bid).status_code == 200
    finally:
        set_map(tracking_window_hours=3)


def test_position_updates_are_rate_limited():
    cust, cl, bid, *_ = job()
    codes = [push(cl, bid, (START[0] + i * 1e-5, START[1])).status_code for i in range(40)]
    assert 429 in codes and codes[0] == 200


# ---------------- admin xaritasi ----------------
def test_the_admin_map_shows_active_jobs_and_sharing_cleaners_only():
    cust, cl, bid, cu, clu = job()
    push(cl, bid)
    done_c, done_cl, done_id, *_ = job()
    done_cl.post(f"/api/bookings/{done_id}/start", headers=H); done_cl.post(f"/api/bookings/{done_id}/complete", headers=H, json={})
    admin, _ = make_user("admin")
    r = admin.get("/api/admin/map")
    assert r.status_code == 200
    m = r.json()
    ids = {b["id"] for b in m["bookings"]}
    assert bid in ids and done_id not in ids
    me = next(b for b in m["bookings"] if b["id"] == bid)
    assert (me["lat"], me["lng"]) == HOME and me["status"] == "accepted" and me["cleaner"] == clu["full_name"] and me["customer"] == cu["full_name"]
    live = next(c for c in m["cleaners"] if c["id"] == clu["id"])
    assert (live["lat"], live["lng"]) == START and live["booking_id"] == bid and live["stale"] is False
    assert all(a["lat"] and a["lng"] for a in m["areas"]) and any(a["active"] >= 1 for a in m["areas"])
    assert cust.get("/api/admin/map").status_code == 403 and cl.get("/api/admin/map").status_code == 403


def test_a_customer_only_sees_the_cleaners_point_of_their_own_job():
    cust, cl, bid, *_ = job()
    cust2, cl2, bid2, *_ = job()
    push(cl, bid); push(cl2, bid2)
    assert cust.get(f"/api/bookings/{bid2}/tracking").status_code == 404
    assert cust2.get(f"/api/bookings/{bid}/tracking").status_code == 404


def test_deleting_an_account_drops_every_exact_point():
    cust, cl, bid, cu, _ = job()
    push(cl, bid)
    cust.post(f"/api/bookings/{bid}/cancel", headers=H, json={})
    assert cust.post("/api/account/delete", headers=H, json={"password": "Uzun-Parol-2026"}).status_code == 200
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM bookings WHERE customer_id = ? AND addr_lat IS NOT NULL", (cu["id"],)).fetchone()[0] == 0
        assert db.execute("SELECT COUNT(*) FROM addresses WHERE user_id = ? AND lat IS NOT NULL", (cu["id"],)).fetchone()[0] == 0
