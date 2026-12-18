"""Tozalovchi jadvali, daromadi va baholar taqsimoti: faqat o'zining ma'lumotlari."""
from starlette.testclient import TestClient

from app.db import get_db
from app.main import app

from .conftest import make_user


def job(cleaner_id, customer_id, when, status="completed", payout=80000, service="Xizmat", review=None):
    with get_db() as db:
        cur = db.execute(
            "INSERT INTO bookings (customer_id, cleaner_id, service_id, area_id, service_name_uz, service_name_ru, service_name_en, area_name_uz, area_name_ru, area_name_en, addr_street, rooms, bathrooms, "
            "scheduled_at, ends_at, duration_min, price_total, commission_bps, commission, cleaner_payout, status) VALUES (?, ?, 1, 1, ?, ?, ?, 'T', 'T', 'T', 'k', 1, 1, ?, ?, 60, ?, 2000, ?, ?, ?)",
            (customer_id, cleaner_id, service, service, service, when, when, payout + 20000, 20000, payout, status))
        if review:
            db.execute("INSERT INTO reviews (booking_id, customer_id, cleaner_id, rating) VALUES (?, ?, ?, ?)", (cur.lastrowid, customer_id, cleaner_id, review))
        return cur.lastrowid


def setup():
    cleaner, cu = make_user("cleaner")
    rival, ru = make_user("cleaner")
    customer, cust = make_user()
    return cleaner, cu["id"], ru["id"], cust["id"]


def test_schedule_lists_only_my_jobs_of_that_week():
    cleaner, me, rival, customer = setup()
    mine = job(me, customer, "2026-12-15 10:00", "accepted")
    job(me, customer, "2026-12-16 10:00", "cancelled")                 # bekor qilingan jadvalda yo'q
    job(me, customer, "2026-12-30 10:00", "accepted")                  # boshqa hafta
    job(rival, customer, "2026-12-15 12:00", "accepted")               # boshqa tozalovchi
    items = cleaner.get("/api/cleaner/schedule?start=2026-12-14").json()["items"]
    assert [i["id"] for i in items] == [mine]
    assert items[0]["address"] and "price" not in items[0]


def test_schedule_validates_input_and_role():
    cleaner, *_ = setup()
    assert cleaner.get("/api/cleaner/schedule?start=emas").status_code == 422
    customer, _ = make_user()
    assert customer.get("/api/cleaner/schedule?start=2026-12-14").status_code == 403
    assert TestClient(app).get("/api/cleaner/schedule?start=2026-12-14").status_code == 401


def test_earnings_add_up_per_month_and_per_service():
    cleaner, me, rival, customer = setup()
    job(me, customer, "2026-11-20 10:00", payout=50000, service="Eski")
    job(me, customer, "2026-12-02 10:00", payout=100000, service="Kundalik")
    job(me, customer, "2026-12-09 10:00", payout=60000, service="Kundalik")
    job(me, customer, "2026-12-10 10:00", "cancelled", payout=999000)
    job(rival, customer, "2026-12-11 10:00", payout=777000)
    r = cleaner.get("/api/cleaner/earnings?month=2026-12").json()
    assert (r["total"], r["jobs"], r["avg"], r["prev_total"]) == (160000, 2, 80000, 50000)
    assert [(s["name_uz"], s["count"], s["total"]) for s in r["by_service"]] == [("Kundalik", 2, 160000)]
    assert [i["payout"] for i in r["items"]] == [60000, 100000]                          # yangisi birinchi
    assert "2026-11" in r["months"] and "2026-12" in r["months"]
    assert cleaner.get("/api/cleaner/earnings?month=2026-13").status_code == 422


def test_dashboard_has_rating_distribution():
    cleaner, me, rival, customer = setup()
    for i, stars in enumerate((5, 5, 4, 1)):
        job(me, customer, f"2026-12-0{i + 1} 10:00", review=stars)
    job(rival, customer, "2026-12-08 10:00", review=2)
    d = cleaner.get("/api/cleaner/dashboard").json()
    assert d["rating_dist"] == {"1": 1, "2": 0, "3": 0, "4": 1, "5": 2}
