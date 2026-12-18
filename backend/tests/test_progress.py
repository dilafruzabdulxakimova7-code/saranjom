"""Jonli tozalash ro'yxati va oldin/keyin foto-hisobot: kim ko'radi, kim o'zgartiradi, qachon."""
import sqlite3

import pytest
from starlette.testclient import TestClient

from app import db as database
from app.config import settings
from app.db import get_db
from app.main import app
from app.utils import fmt_dt, now_local

from .conftest import H, add_address, book, make_user

JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 64
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


def accepted(extras=()):
    """(mijoz, tozalovchi, buyurtma id): tozalovchi qabul qilgan buyurtma."""
    cust, _ = make_user()
    cleaner, _ = make_user("cleaner")
    r = book(cust, add_address(cust), days=2, extras=list(extras))
    assert r.status_code == 201, r.text
    bid = r.json()["booking"]["id"]
    assert cleaner.post(f"/api/bookings/{bid}/accept", headers=H).status_code == 200
    return cust, cleaner, bid


def started(extras=()):
    cust, cleaner, bid = accepted(extras)
    with get_db() as db:
        db.execute("UPDATE bookings SET scheduled_at = ?, ends_at = ? WHERE id = ?", (fmt_dt(now_local()), fmt_dt(now_local()), bid))
    assert cleaner.post(f"/api/bookings/{bid}/start", headers=H).status_code == 200
    return cust, cleaner, bid


def tasks(client, bid):
    return client.get(f"/api/bookings/{bid}").json()["booking"]["tasks"]


# ---------------- Ro'yxat ----------------
def test_every_booking_starts_with_the_checklist_of_its_service_and_extras():
    cust, _ = make_user()
    extra = cust.get("/api/catalog").json()["extras"][0]
    r = book(cust, add_address(cust), extras=[extra["slug"]])
    b = r.json()["booking"]
    keys = [t["key"] for t in b["tasks"]]
    assert len(keys) >= 5 and keys[-1] == f"extra:{extra['slug']}" and not any(t["done"] for t in b["tasks"])
    assert b["progress"] == {"done": 0, "total": len(keys)}


def test_only_the_assigned_cleaner_ticks_items_and_only_while_working():
    cust, cleaner, bid = accepted()
    key = tasks(cust, bid)[0]["key"]
    assert cleaner.post(f"/api/bookings/{bid}/tasks/{key}", headers=H, json={"done": True}).status_code == 409      # hali boshlanmagan
    cust, cleaner, bid = started()
    key = tasks(cust, bid)[0]["key"]
    other_cleaner, _ = make_user("cleaner")
    for who in (cust, other_cleaner, TestClient(app)):
        assert who.post(f"/api/bookings/{bid}/tasks/{key}", headers=H, json={"done": True}).status_code in (401, 403, 404)
    assert cleaner.post(f"/api/bookings/{bid}/tasks/yoq-band", headers=H, json={"done": True}).status_code == 404
    r = cleaner.post(f"/api/bookings/{bid}/tasks/{key}", headers=H, json={"done": True})
    assert r.status_code == 200 and r.json()["progress"]["done"] == 1
    assert tasks(cust, bid)[0]["done"] is True                                   # mijoz darhol ko'radi
    assert cleaner.post(f"/api/bookings/{bid}/tasks/{key}", headers=H, json={"done": False}).json()["progress"]["done"] == 0


def test_a_cleaner_cannot_see_the_checklist_of_an_offer_they_have_not_taken():
    cust, _ = make_user()
    bid = book(cust, add_address(cust)).json()["booking"]["id"]
    other, _ = make_user("cleaner")
    offer = next(o for o in other.get("/api/cleaner/offers").json()["items"] if o["id"] == bid)
    assert "tasks" not in offer and "photos" not in offer


def test_old_bookings_get_a_checklist_when_the_database_starts(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    monkeypatch.setattr(settings, "DB_PATH", path)
    database.init_db()
    con = database.connect()
    con.execute("INSERT INTO users (full_name, email, password_hash, role) VALUES ('M', 'm@t.uz', 'x', 'customer')")
    for status in ("pending", "completed", "cancelled"):
        con.execute("INSERT INTO bookings (customer_id, service_id, area_id, service_name_uz, service_name_ru, area_name_uz, area_name_ru, addr_street, rooms, bathrooms, "
                    "scheduled_at, ends_at, duration_min, price_total, commission_bps, commission, cleaner_payout, status) VALUES (1, 1, 1, 'a', 'a', 'a', 'a', 'k', 1, 1, "
                    "'2030-01-01 10:00', '2030-01-01 11:00', 60, 10, 2000, 2, 8, ?)", (status,))
    con.close()
    database.init_db()
    database.init_db()
    con = database.connect()
    counts = {r[0]: (r[1], r[2]) for r in con.execute("SELECT b.status, COUNT(t.id), COUNT(t.done_at) FROM bookings b LEFT JOIN booking_tasks t ON t.booking_id = b.id GROUP BY b.status")}
    con.close()
    assert counts["pending"][0] > 0 and counts["pending"][1] == 0
    assert counts["completed"][0] > 0 and counts["completed"][1] == counts["completed"][0]      # bajarilganlari hammasi belgilangan
    assert counts["cancelled"] == (0, 0)


# ---------------- Suratlar ----------------
def upload(client, bid, kind="before", data=JPEG):
    return client.post(f"/api/bookings/{bid}/photos?kind={kind}", headers={**H, "content-type": "application/octet-stream"}, content=data)


def test_cleaner_uploads_photos_and_both_sides_can_see_them():
    cust, cleaner, bid = accepted()
    r = upload(cleaner, bid)
    assert r.status_code == 201, r.text
    photo = r.json()["item"]
    assert photo["kind"] == "before" and "filename" not in photo
    for who in (cust, cleaner, make_user("admin")[0]):
        got = who.get(f"/api/booking-photos/{photo['id']}")
        assert got.status_code == 200 and got.headers["content-type"] == "image/jpeg" and "no-store" in got.headers["cache-control"]
    assert [p["id"] for p in cust.get(f"/api/bookings/{bid}").json()["booking"]["photos"]] == [photo["id"]]


def test_strangers_cannot_open_or_change_photos():
    cust, cleaner, bid = accepted()
    pid = upload(cleaner, bid).json()["item"]["id"]
    stranger, _ = make_user()
    rival, _ = make_user("cleaner")
    for who in (stranger, rival, TestClient(app)):
        assert who.get(f"/api/booking-photos/{pid}").status_code in (401, 404)
    assert upload(rival, bid).status_code in (403, 404, 409)
    assert upload(cust, bid).status_code == 403                                   # mijoz suratni yuklay olmaydi (hisobotni tozalovchi beradi)
    assert cust.delete(f"/api/bookings/{bid}/photos/{pid}", headers=H).status_code in (403, 404)
    assert rival.delete(f"/api/bookings/{bid}/photos/{pid}", headers=H).status_code in (403, 404)


def test_only_images_within_limits_and_only_while_the_job_is_open():
    cust, cleaner, bid = accepted()
    assert upload(cleaner, bid, data=b"%PDF-1.4 hujjat").status_code == 415      # PDF emas, faqat rasm
    assert upload(cleaner, bid, data=b"MZ\x90\x00 dastur").status_code == 415
    assert upload(cleaner, bid, kind="yon").status_code == 422
    for _ in range(6):
        assert upload(cleaner, bid, data=PNG).status_code == 201
    assert upload(cleaner, bid, data=PNG).status_code == 409                      # bir turda 6 tagacha
    assert upload(cleaner, bid, kind="after", data=PNG).status_code == 201
    fresh, _ = make_user()
    pending = book(fresh, add_address(fresh)).json()["booking"]["id"]
    assert upload(cleaner, pending).status_code in (403, 404, 409)                # hali qabul qilinmagan


def test_uploader_can_remove_a_photo_and_the_file_goes_too():
    cust, cleaner, bid = accepted()
    pid = upload(cleaner, bid).json()["item"]["id"]
    with get_db() as db:
        name = db.execute("SELECT filename FROM booking_photos WHERE id = ?", (pid,)).fetchone()["filename"]
    assert (settings.UPLOAD_DIR / "docs" / name).exists()
    assert cleaner.delete(f"/api/bookings/{bid}/photos/{pid}", headers=H).status_code == 200
    assert not (settings.UPLOAD_DIR / "docs" / name).exists()
    assert cust.get(f"/api/booking-photos/{pid}").status_code == 404


def test_deleting_the_customer_account_erases_photos_of_their_home():
    cust, cleaner, bid = accepted()
    pid = upload(cleaner, bid).json()["item"]["id"]
    with get_db() as db:
        name = db.execute("SELECT filename FROM booking_photos WHERE id = ?", (pid,)).fetchone()["filename"]
        db.execute("UPDATE bookings SET status = 'completed' WHERE id = ?", (bid,))       # faol buyurtma bo'lsa o'chirib bo'lmaydi
    assert cust.post("/api/account/delete", headers=H, json={"password": "Uzun-Parol-2026"}).status_code == 200
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM booking_photos WHERE id = ?", (pid,)).fetchone()[0] == 0
    assert not (settings.UPLOAD_DIR / "docs" / name).exists()


def test_the_demo_shows_progress_and_photos_right_away(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "DB_PATH", tmp_path / "demo.db")
    monkeypatch.setattr(settings, "UPLOAD_DIR", tmp_path / "uploads")
    database.init_db()
    from scripts import seed
    seed.seed()
    con = database.connect()
    try:
        running = con.execute("SELECT b.id FROM bookings b WHERE b.status = 'in_progress'").fetchall()
        assert running
        for (bid,) in running:
            done, total = con.execute("SELECT COUNT(done_at), COUNT(*) FROM booking_tasks WHERE booking_id = ?", (bid,)).fetchone()
            assert 0 < done < total
        kinds = {r[0] for r in con.execute("SELECT kind FROM booking_photos")}
        assert kinds == {"before", "after"}
        assert all((tmp_path / "uploads" / "docs" / r[0]).exists() for r in con.execute("SELECT filename FROM booking_photos"))
    finally:
        con.close()
