"""Mijoz paneli: oylik xarajat, faol ish, boshlash yo'riqnomasi uchun haqiqiy hisoblar."""
from app.db import get_db
from app.utils import fmt_dt, now_local

from .conftest import H, add_address, book, make_user
from .test_cleaner_pages import job


def test_monthly_spending_covers_six_months_and_adds_up():
    customer, user = make_user()
    cleaner, cu = make_user("cleaner")
    this = now_local().strftime("%Y-%m")
    job(cu["id"], user["id"], f"{this}-01 10:00", payout=80000)
    job(cu["id"], user["id"], f"{this}-02 10:00", "cancelled", payout=500000)
    d = customer.get("/api/customer/dashboard").json()
    assert len(d["monthly"]) == 6 and d["monthly"][-1] == {"month": this, "total": 100000}       # to'langan summa = ulush + komissiya
    assert all(m["total"] == 0 for m in d["monthly"][:-1])


def test_setup_counts_and_last_completed():
    customer, user = make_user()
    cleaner, cu = make_user("cleaner")
    d = customer.get("/api/customer/dashboard").json()
    assert d["setup"] == {"addresses": 0, "bookings": 0, "reviews": 0, "passkeys": 0, "favorites": 0} and d["last_completed"] is None
    add_address(customer)
    customer.post("/api/favorites/1", headers=H)
    bid = job(cu["id"], user["id"], "2026-11-02 10:00", review=5)
    d = customer.get("/api/customer/dashboard").json()
    assert d["setup"] == {"addresses": 1, "bookings": 1, "reviews": 1, "passkeys": 0, "favorites": 1}
    assert d["last_completed"]["id"] == bid and d["last_completed"]["service_id"] == 1


def test_a_running_job_is_returned_as_live():
    customer, user = make_user()
    cleaner, cu = make_user("cleaner")
    assert customer.get("/api/customer/dashboard").json()["live"] is None
    bid = book(customer, add_address(customer)).json()["booking"]["id"]
    with get_db() as db:
        db.execute("UPDATE bookings SET status = 'in_progress', cleaner_id = ?, scheduled_at = ? WHERE id = ?", (cu["id"], fmt_dt(now_local()), bid))
    live = customer.get("/api/customer/dashboard").json()["live"]
    assert live["id"] == bid and live["progress"]["total"] >= 5
