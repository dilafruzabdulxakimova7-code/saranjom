"""Admin tahlili: raqamlar bazadagi aniq ma'lum qatorlardan hisoblanadi; faqat admin ko'radi."""
from datetime import date, datetime, timedelta

import pytest
from starlette.testclient import TestClient

from app import analytics
from app import db as database
from app.config import settings
from app.main import app

from .conftest import make_user

TODAY = date(2026, 12, 18)         # davr: 12-12 .. 12-18; oldingi davr: 12-05 .. 12-11


@pytest.fixture()
def fixed(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "DB_PATH", tmp_path / "an.db")
    database.init_db()
    con = database.connect()
    for i, (name, role) in enumerate([("C1", "customer"), ("C2", "customer"), ("K1", "cleaner"), ("K2", "cleaner")], 1):
        con.execute("INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, 'x', ?)", (name, f"u{i}@t.uz", role))
        if role == "cleaner":
            con.execute("INSERT INTO cleaner_profiles (user_id, status) VALUES (?, 'approved')", (i,))

    def booking(when, status, price, customer, cleaner, created=None):
        commission = price // 5
        cur = con.execute(
            "INSERT INTO bookings (customer_id, cleaner_id, service_id, area_id, service_name_uz, service_name_ru, area_name_uz, area_name_ru, addr_street, rooms, bathrooms, "
            "scheduled_at, ends_at, duration_min, price_total, commission_bps, commission, cleaner_payout, status, created_at) VALUES (?, ?, 1, 1, 'Xizmat', 'Услуга', 'Tuman', 'Район', 'k', 1, 1, ?, ?, 60, ?, 2000, ?, ?, ?, ?)",
            (customer, cleaner, when, when, price, commission, price - commission, status, created or when))
        return cur.lastrowid

    def event(bid, kind, at):
        con.execute("INSERT INTO booking_events (booking_id, type, created_at) VALUES (?, ?, ?)", (bid, kind, at))

    def review(bid, customer, cleaner, rating):
        con.execute("INSERT INTO reviews (booking_id, customer_id, cleaner_id, rating) VALUES (?, ?, ?, ?)", (bid, customer, cleaner, rating))

    b0 = booking("2026-12-07 10:00", "completed", 80000, 1, 3)                      # oldingi davr
    b1 = booking("2026-12-12 10:00", "completed", 100000, 1, 3)
    b2 = booking("2026-12-14 14:00", "completed", 200000, 1, 3)
    b3 = booking("2026-12-15 09:00", "completed", 150000, 2, 4)
    booking("2026-12-16 11:00", "cancelled", 90000, 2, None)
    booking("2026-12-20 10:00", "pending", 70000, 2, None)                         # davrdan keyin
    for bid, mins in ((b1, 30), (b2, 60)):
        event(bid, "created", "2026-12-10 08:00:00")
        event(bid, "accepted", (datetime(2026, 12, 10, 8) + timedelta(minutes=mins)).strftime("%Y-%m-%d %H:%M:%S"))
    review(b1, 1, 3, 5)
    review(b2, 1, 3, 4)
    con.close()


def test_numbers_come_from_the_rows(fixed):
    with database.get_db() as db:
        r = analytics.build(db, 7, TODAY)
    k = r["kpis"]
    assert (k["jobs"]["value"], k["jobs"]["prev"]) == (4, 1)                         # bekor qilingani ham sanaladi, davrdan keyingisi yo'q
    assert (k["completed"]["value"], k["completed"]["prev"]) == (3, 1)
    assert (k["revenue"]["value"], k["revenue"]["prev"]) == (450000, 80000)
    assert k["commission"]["value"] == 90000 and k["avg_order"]["value"] == 150000
    assert k["cancel_rate"]["value"] == 25.0                                          # 4 ta ishning 1 tasi
    assert k["rating"]["value"] == 4.5
    assert r["avg_accept_minutes"] == 45
    assert r["repeat_rate"] == 50.0                                                    # C1 ning 3 ta bajarilgan buyurtmasi bor, C2 niki 1 ta


def test_trend_has_one_point_per_day(fixed):
    with database.get_db() as db:
        r = analytics.build(db, 7, TODAY)
    days = {d["day"]: d for d in r["trend"]}
    assert len(r["trend"]) == 7 and r["trend"][0]["day"] == "2026-12-12" and r["trend"][-1]["day"] == "2026-12-18"
    assert days["2026-12-14"]["revenue"] == 200000 and days["2026-12-13"]["revenue"] == 0 and days["2026-12-16"]["jobs"] == 1


def test_heatmap_counts_active_jobs_by_weekday_and_hour(fixed):
    with database.get_db() as db:
        r = analytics.build(db, 7, TODAY)
    h = r["heatmap"]
    assert len(h["cells"]) == 7 and all(len(row) == len(h["hours"]) for row in h["cells"])
    assert sum(map(sum, h["cells"])) == 3                                              # bekor qilingani sanalmaydi
    sat = date(2026, 12, 12).weekday()
    assert h["cells"][sat][h["hours"].index(10)] == 1 and h["max"] == 1


def test_funnel_never_grows_and_leaders_are_ranked(fixed):
    with database.get_db() as db:
        r = analytics.build(db, 7, TODAY)
    f = r["funnel"]
    assert [f["jobs"], f["staffed"], f["completed"], f["reviewed"]] == [4, 3, 3, 2]
    top = r["top_cleaners"]
    assert [c["name"] for c in top] == ["K1", "K2"] and top[0]["completed"] == 2 and top[0]["rating"] == 4.5 and top[0]["level"] == "bronze"


def test_period_must_be_one_of_the_offered(fixed):
    with database.get_db() as db:
        for bad in (0, 5, 400):
            with pytest.raises(ValueError):
                analytics.build(db, bad, TODAY)


def test_only_admin_sees_analytics():
    assert TestClient(app).get("/api/admin/analytics").status_code == 401
    customer, _ = make_user()
    assert customer.get("/api/admin/analytics").status_code == 403
    admin, _ = make_user("admin")
    r = admin.get("/api/admin/analytics?days=30")
    assert r.status_code == 200 and {"kpis", "trend", "heatmap", "funnel", "top_cleaners"} <= set(r.json())
    assert admin.get("/api/admin/analytics?days=13").status_code == 422


def test_dashboard_lists_recent_activity_newest_first():
    from .conftest import add_address, book
    customer, _ = make_user()
    ids = [book(customer, add_address(customer), days=2 + i).json()["booking"]["id"] for i in range(3)]
    admin, _ = make_user("admin")
    d = admin.get("/api/admin/dashboard").json()
    recent = d["recent"]
    assert 3 <= len(recent) <= 8
    assert [r["booking_id"] for r in recent[:3]] == ids[::-1]                     # eng yangisi birinchi
    assert {"type", "created_at", "booking_id", "service_name_uz", "service_name_ru", "service_name_en"} <= set(recent[0])
    assert d["totals"]["today"] >= 0 and "attention" in d


# ---------------- Batafsil ro'yxatlar (diagramma/katak bosilganda) ----------------
def jobs_of(fixed_db, **kw):
    with database.get_db() as db:
        return analytics.jobs(db, kw.pop("days", 7), TODAY, **kw)


def test_detail_lists_match_the_numbers_they_explain(fixed):
    assert sorted(j["id"] for j in jobs_of(fixed, kind="completed")) == [2, 3, 4]          # bajarilgan 3 ta (davrdagi)
    assert [j["status"] for j in jobs_of(fixed, kind="cancelled")] == ["cancelled"]
    assert len(jobs_of(fixed, kind="jobs")) == 4 and len(jobs_of(fixed, kind="staffed")) == 3 and len(jobs_of(fixed, kind="reviewed")) == 2
    sat = date(2026, 12, 12).weekday()
    assert [j["id"] for j in jobs_of(fixed, kind="slot", weekday=sat, hour=10)] == [2]       # talab xaritasidagi katak
    assert [j["id"] for j in jobs_of(fixed, kind="day", date="2026-12-14")] == [3]           # diagramma ustuni
    first = jobs_of(fixed, kind="completed")[0]
    assert {"id", "status", "scheduled_at", "service_name_uz", "service_name_ru", "service_name_en", "customer", "cleaner", "price_total"} <= set(first)


def test_detail_lists_reject_nonsense(fixed):
    for bad in ({"kind": "hamma"}, {"kind": "slot"}, {"kind": "slot", "weekday": 9, "hour": 10}, {"kind": "day", "date": "kecha"}, {"days": 5}):
        with pytest.raises(ValueError):
            jobs_of(fixed, **bad)


def test_detail_route_is_admin_only_and_validates():
    assert TestClient(app).get("/api/admin/analytics/jobs?kind=completed").status_code == 401
    customer, _ = make_user()
    assert customer.get("/api/admin/analytics/jobs?kind=completed").status_code == 403
    admin, _ = make_user("admin")
    assert admin.get("/api/admin/analytics/jobs?kind=completed&days=30").status_code == 200
    assert admin.get("/api/admin/analytics/jobs?kind=slot&days=30").status_code == 422


def test_user_detail_carries_stats_for_the_drawer():
    admin, _ = make_user("admin")
    cleaner, cu = make_user("cleaner")
    customer, user = make_user()
    d = admin.get(f"/api/admin/users/{cu['id']}").json()["user"]
    assert d["stats"]["completed"] == 0 and d["level"]["level"] == "new" and "last_seen" in d
    d = admin.get(f"/api/admin/users/{user['id']}").json()["user"]
    assert {"bookings", "completed", "spent"} <= set(d["stats"])
