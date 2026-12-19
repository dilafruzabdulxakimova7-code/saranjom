"""Foydalanuvchi sozlamalari: bildirishnoma tanlovlari haqiqatan ishlaydi; ma'lumotlarni yuklab olish faqat o'zining ma'lumoti."""
from starlette.testclient import TestClient

from app.db import get_db
from app.main import app

from .conftest import H, add_address, book, make_user


def count(user_id, kind):
    with get_db() as db:
        return db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND type = ?", (user_id, kind)).fetchone()[0]


def test_preferences_have_sensible_defaults_and_can_be_changed():
    client, _ = make_user()
    assert client.get("/api/account/prefs").json()["prefs"] == {"chat": True, "offers": True}
    r = client.put("/api/account/prefs", headers=H, json={"chat": False, "offers": True})
    assert r.status_code == 200 and client.get("/api/account/prefs").json()["prefs"] == {"chat": False, "offers": True}
    assert client.put("/api/account/prefs", headers=H, json={"chat": "ha"}).status_code == 422
    assert client.put("/api/account/prefs", headers=H, json={"chat": True, "offers": True, "boshqa": 1}).status_code == 422
    assert TestClient(app).get("/api/account/prefs").status_code == 401


def test_switching_chat_notifications_off_silences_them_but_not_the_booking_updates():
    customer, cu = make_user()
    cleaner, cl = make_user("cleaner", areas=(1,))
    bid = book(customer, add_address(customer), days=2).json()["booking"]["id"]
    assert cleaner.post(f"/api/bookings/{bid}/accept", headers=H).status_code == 200
    customer.put("/api/account/prefs", headers=H, json={"chat": False, "offers": True})
    before_chat, before_updates = count(cu["id"], "message_new"), count(cu["id"], "booking_accepted") + count(cu["id"], "offer_accepted")
    assert cleaner.post(f"/api/bookings/{bid}/messages", headers=H, json={"body": "Salom, men yo'ldaman"}).status_code in (200, 201)
    assert count(cu["id"], "message_new") == before_chat                              # o'chirilgan: yangi xabar kelmaydi
    cleaner.put("/api/account/prefs", headers=H, json={"chat": True, "offers": True})
    customer.put("/api/account/prefs", headers=H, json={"chat": True, "offers": True})
    cleaner.post(f"/api/bookings/{bid}/messages", headers=H, json={"body": "Yana salom"})
    assert count(cu["id"], "message_new") == before_chat + 1                          # qayta yoqilsa — keladi
    assert count(cu["id"], "booking_accepted") + count(cu["id"], "offer_accepted") >= before_updates


def test_offer_notifications_can_be_switched_off_by_a_cleaner():
    cleaner, cl = make_user("cleaner", areas=(1,))
    cleaner.put("/api/account/prefs", headers=H, json={"chat": True, "offers": False})
    before = count(cl["id"], "offer_new")
    customer, _ = make_user()
    book(customer, add_address(customer), days=2)
    assert count(cl["id"], "offer_new") == before
    cleaner.put("/api/account/prefs", headers=H, json={"chat": True, "offers": True})
    book(customer, add_address(customer), days=3)
    assert count(cl["id"], "offer_new") == before + 1


def test_data_export_contains_my_data_only_and_no_secrets():
    me, user = make_user()
    other, stranger = make_user()
    mine = book(me, add_address(me), days=2).json()["booking"]["id"]
    theirs = book(other, add_address(other), days=2).json()["booking"]["id"]
    r = me.get("/api/account/export")
    assert r.status_code == 200 and "attachment" in r.headers["content-disposition"] and r.headers["cache-control"] == "no-store"
    data = r.json()
    assert data["profile"]["email"] == user["email"] and [b["id"] for b in data["bookings"]] == [mine] and len(data["addresses"]) == 1
    text = r.text
    assert "password_hash" not in text and "scrypt" not in text.lower() and stranger["email"] not in text and str(theirs) not in [str(b["id"]) for b in data["bookings"]]
    assert TestClient(app).get("/api/account/export").status_code == 401


def test_a_cleaners_export_does_not_reveal_the_platform_commission():
    """Ilovada tozalovchi buyurtma narxini ham, komissiyani ham ko'rmaydi (faqat o'z ulushini). Eksport shuni buzmasligi kerak."""
    cust, _ = make_user()
    cleaner, _ = make_user("cleaner")
    bid = book(cust, add_address(cust), days=2).json()["booking"]["id"]
    assert cleaner.post(f"/api/bookings/{bid}/accept", headers=H).status_code == 200
    shown = cleaner.get(f"/api/bookings/{bid}").json()["booking"]
    rows = cleaner.get("/api/account/export").json()["bookings"]
    assert [r["id"] for r in rows] == [bid]
    assert "price_total" not in rows[0] and "commission" not in rows[0]
    assert rows[0]["cleaner_payout"] == shown["cleaner_payout"]    # ilovada ko'rsatilgan o'z ulushi bilan bir xil
    mine = cust.get("/api/account/export").json()["bookings"][0]
    assert "cleaner_payout" not in mine and "commission" not in mine   # mijoz tozalovchi ulushini ko'rmaydi
    assert mine["price_total"] == cust.get(f"/api/bookings/{bid}").json()["booking"]["price_total"]   # mijoz o'z to'lagan summasini oladi
