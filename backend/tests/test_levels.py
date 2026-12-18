"""Tozalovchi darajalari: faqat haqiqiy bajarilgan ishlar va baholardan hisoblanadi."""
import pytest
from starlette.testclient import TestClient

from app.db import get_db
from app.levels import level_for, progress
from app.main import app

from .conftest import H, make_user


@pytest.mark.parametrize("completed,rating,reviews,expected", [
    (0, None, 0, "new"), (1, None, 0, "bronze"), (9, 5.0, 9, "bronze"),
    (10, 4.3, 3, "silver"), (10, 4.2, 5, "bronze"), (10, 4.9, 2, "bronze"),          # past baho yoki kam sharh darajani oshirmaydi
    (30, 4.6, 8, "gold"), (30, 4.5, 20, "silver"),
    (100, 4.8, 20, "diamond"), (500, 4.7, 90, "gold"),
])
def test_level_needs_jobs_and_good_reviews(completed, rating, reviews, expected):
    assert level_for(completed, rating, reviews) == expected


def test_progress_tells_what_is_missing():
    p = progress(4, 4.7, 3)
    assert p["level"] == "bronze" and p["next"] == "silver"
    assert p["needs"] == {"completed": 10, "rating": 4.3, "reviews": 3} and 0 < p["pct"] < 100
    top = progress(150, 4.9, 40)
    assert top["level"] == "diamond" and top["next"] is None and top["pct"] == 100
    assert progress(0, None, 0)["next"] == "bronze"


def test_public_cleaners_show_their_level():
    _, cleaner = make_user("cleaner")
    with get_db() as db:
        db.execute("UPDATE cleaner_profiles SET show_publicly = 1 WHERE user_id = ?", (cleaner["id"],))
    items = TestClient(app).get("/api/public/cleaners").json()["items"]
    assert items and all(it["level"] in {"new", "bronze", "silver", "gold", "diamond"} for it in items)


def test_cleaner_sees_progress_on_the_dashboard():
    client, user = make_user("cleaner")
    data = client.get("/api/cleaner/dashboard").json()
    assert data["level"]["level"] == "new" and data["level"]["next"] == "bronze"
    with get_db() as db:
        customer = make_user()[1]["id"]
        db.execute("INSERT INTO bookings (customer_id, cleaner_id, service_id, area_id, service_name_uz, service_name_ru, area_name_uz, area_name_ru, addr_street, rooms, bathrooms, "
                   "scheduled_at, ends_at, duration_min, price_total, commission_bps, commission, cleaner_payout, status) VALUES (?, ?, 1, 1, 'a', 'a', 'a', 'a', 'k', 1, 1, "
                   "'2026-01-01 10:00', '2026-01-01 11:00', 60, 10, 2000, 2, 8, 'completed')", (customer, user["id"]))
    assert client.get("/api/cleaner/dashboard").json()["level"]["level"] == "bronze"
