"""Uch til: lug'atlar to'liq, server va katalog ingliz tilida ishlaydi, eski baza hech narsa yo'qotmay yangilanadi."""
import json
import re
import sqlite3
from pathlib import Path

import pytest
from starlette.testclient import TestClient

from app import channels, db as database
from app.config import settings
from app.main import app
from app.messages_ru import RU

from .conftest import H, add_address, book, make_user

FRONTEND = Path(__file__).resolve().parents[2] / "frontend"


def dictionary(name):
    s = (FRONTEND / "js" / f"i18n-{name}.js").read_text(encoding="utf-8")
    return json.loads(s[s.index("{"): s.rindex("}") + 1])


def holes(text):
    return sorted(re.findall(r"\{(\w+)\}", text))


def test_english_covers_everything_russian_does():
    ru, en = dictionary("ru"), dictionary("en")
    assert sorted(set(ru) - set(en)) == []
    assert [k for k in ru if holes(en[k]) != holes(k)] == []
    assert [v for v in en.values() if re.search("[А-Яа-я]", v)] == []
    assert "/js/i18n-en.js" in (FRONTEND / "sw.js").read_text(encoding="utf-8")


def test_server_messages_are_complete_in_english():
    from app.messages_en import EN
    assert sorted(set(RU) - set(EN)) == []
    assert [k for k in RU if holes(EN[k]) != holes(k)] == []
    assert [v for v in EN.values() if re.search("[А-Яа-я]", v)] == []


@pytest.mark.parametrize("cookie,header", [("en", None), (None, "en-US,en;q=0.9")], ids=["cookie", "browser language"])
def test_errors_arrive_in_english(cookie, header):
    c = TestClient(app)
    if cookie:
        c.cookies.set("lang", cookie)
    r = c.post("/api/auth/login", headers={**H, **({"Accept-Language": header} if header else {})}, json={"login": "yoq@t.uz", "password": "Notogri-Parol-1"})
    assert r.status_code == 401 and "password" in r.text.lower() and "parol" not in r.text.lower()


def test_a_user_can_choose_english():
    client, _ = make_user()
    r = client.patch("/api/account/profile", headers=H, json={"lang": "en"})
    assert r.status_code == 200, r.text
    assert client.get("/api/auth/me").json()["user"]["lang"] == "en"


def test_codes_are_mailed_in_english(monkeypatch):
    sent = []
    monkeypatch.setattr(channels, "send_email", lambda to, subject, body: sent.append(subject + " " + body) or True)
    channels.send_reset_code("a@t.uz", "123456", "en")
    channels.send_signup_code("a@t.uz", "654321", "en")
    assert len(sent) == 2 and all("code" in s.lower() and "kod" not in s.lower() for s in sent)


# ---------------- Katalog va buyurtmalar ----------------
def test_the_seeded_catalog_has_english_names():
    data = TestClient(app).get("/api/catalog").json()
    for group, seed in (("services", database.SERVICES), ("extras", database.EXTRAS), ("areas", database.AREAS)):
        seeded = [x for x in data[group] if x["slug"] in {s[0] for s in seed}]
        assert seeded and all(x["name_en"] for x in seeded), group
    assert all(x["desc_en"] for x in data["services"] if x["slug"] == "standard")


def test_bookings_remember_the_english_names():
    client, _ = make_user()
    catalog = client.get("/api/catalog").json()
    extra = catalog["extras"][0]
    r = book(client, add_address(client), days=9, extras=[extra["slug"]])
    assert r.status_code == 201, r.text
    b = r.json()["booking"]
    assert b["service_name_en"] == next(s["name_en"] for s in catalog["services"] if s["id"] == 1) != ""
    assert b["area_name_en"] == next(a["name_en"] for a in catalog["areas"] if a["id"] == 1) != ""
    assert b["extras"][0]["name_en"] == extra["name_en"]


def test_the_admin_can_name_a_new_district_in_english():
    admin, _ = make_user("admin")
    r = admin.post("/api/admin/areas", headers=H, json={"slug": "sinov-en", "name_uz": "Sinov tumani", "name_ru": "Тестовый район",
                                                       "name_en": "Test district", "surcharge": 0, "is_active": False})
    assert r.status_code == 201, r.text
    assert any(a["name_en"] == "Test district" for a in admin.get("/api/admin/areas").json()["items"])


# ---------------- Eski baza ----------------
def old_schema():
    """Inglizchadan oldingi sxema: yangi ustunlar yo'q, til faqat uz/ru."""
    s = re.sub(r"\n[ \t]+(name_en|desc_en|service_name_en|area_name_en)[ \t][^\n]*", "", database.SCHEMA)
    assert "CHECK (lang IN ('uz', 'ru', 'en'))" in s
    return s.replace("CHECK (lang IN ('uz', 'ru', 'en'))", "CHECK (lang IN ('uz', 'ru'))")


def test_an_old_database_learns_english_without_losing_anything(tmp_path, monkeypatch):
    path = tmp_path / "old.db"
    con = sqlite3.connect(path, isolation_level=None)
    con.executescript(old_schema())
    con.execute("INSERT INTO areas (slug, name_uz, name_ru, surcharge, sort) VALUES ('yunusobod', 'Yunusobod', 'Юнусабад', 0, 1)")
    con.execute("INSERT INTO areas (slug, name_uz, name_ru, surcharge, sort) VALUES ('oz-tumanim', 'O''z tumanim', 'Мой район', 0, 2)")
    con.execute("INSERT INTO services (slug, name_uz, name_ru, desc_uz, desc_ru, icon, base_price, price_per_room, price_per_bathroom, "
                "base_minutes, minutes_per_room, minutes_per_bathroom, sort) VALUES ('standard','Kundalik tozalash','Уборка','a','b','sparkle',1,1,1,1,1,1,1)")
    con.execute("INSERT INTO users (full_name, email, password_hash, role, lang) VALUES ('Eski Mijoz', 'eski@t.uz', 'x', 'customer', 'ru')")
    con.execute("INSERT INTO sessions (id, user_id) VALUES ('s1', 1)")
    con.execute("INSERT INTO addresses (user_id, area_id, label, street) VALUES (1, 1, 'Uy', 'Eski ko''cha 1')")
    con.execute("INSERT INTO bookings (customer_id, service_id, area_id, service_name_uz, service_name_ru, area_name_uz, area_name_ru, "
                "addr_street, rooms, bathrooms, scheduled_at, ends_at, duration_min, price_total, commission_bps, commission, cleaner_payout) "
                "VALUES (1, 1, 1, 'Kundalik tozalash', 'Уборка', 'Yunusobod', 'Юнусабад', 'k', 1, 1, '2030-01-01 10:00', '2030-01-01 11:00', 60, 10, 2000, 2, 8)")
    con.close()

    monkeypatch.setattr(settings, "DB_PATH", path)
    database.init_db()
    database.init_db()      # ikkinchi marta ham xato bermaydi

    con = database.connect()
    try:
        count = lambda table: con.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]  # noqa: E731
        assert [count(t) for t in ("users", "sessions", "addresses", "bookings")] == [1, 1, 1, 1]
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        con.execute("UPDATE users SET lang = 'en' WHERE id = 1")
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE users SET lang = 'de' WHERE id = 1")
        assert [r[0] for r in con.execute("SELECT name_en FROM areas ORDER BY id")] == ["Yunusabad", ""]
        assert con.execute("SELECT name_en FROM services").fetchone()[0] != ""
        assert tuple(con.execute("SELECT service_name_en, area_name_en FROM bookings").fetchone()) == ("Regular cleaning", "Yunusabad")
    finally:
        con.close()


def test_the_demo_seed_carries_english_names_too(tmp_path, monkeypatch):
    path = tmp_path / "demo.db"
    monkeypatch.setattr(settings, "DB_PATH", path)
    database.init_db()
    from scripts import seed
    seed.seed()
    con = database.connect()
    try:
        total, named = con.execute("SELECT COUNT(*), SUM(service_name_en <> '' AND area_name_en <> '') FROM bookings").fetchone()
        assert total > 0 and named == total
        assert all(e["name_en"] for (raw,) in con.execute("SELECT extras FROM bookings") for e in json.loads(raw))
    finally:
        con.close()


# ---------------- /uz /ru /en manzillari ----------------
@pytest.mark.parametrize("path,target,lang", [("/uz", "/#/", "uz"), ("/ru/", "/#/", "ru"), ("/en/login", "/#/login", "en"), ("/uz/services", "/#/services", "uz")])
def test_language_addresses_lead_into_the_app(path, target, lang):
    r = TestClient(app).get(path, follow_redirects=False)
    assert r.status_code == 302 and r.headers["location"] == target and f"lang={lang}" in r.headers["set-cookie"]


def test_a_language_address_cannot_send_the_visitor_elsewhere():
    r = TestClient(app).get("/en//evil.example/x", follow_redirects=False)
    assert r.headers["location"].startswith("/#/")
