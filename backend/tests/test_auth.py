"""Ro'yxatdan o'tishda email kodi, "meni eslab qol", parol qoidalari, sessiyalar ro'yxati."""
import itertools
import sqlite3

import jwt
import pytest
from starlette.testclient import TestClient

import app.channels as channels
import app.usersync as usersync
from app.config import settings
from app.db import get_db, init_db
from app.main import app

from .conftest import H, PASSWORD, make_user

_n = itertools.count()


def body(**extra):
    return {"full_name": "Kod Sinov", "email": f"code{next(_n)}@t.uz", "password": PASSWORD, "accept_terms": True, **extra}


def register(client, data):
    return client.post("/api/auth/register", headers=H, json=data)


def login(email, **extra):
    return TestClient(app).post("/api/auth/login", headers=H, json={"login": email, "password": PASSWORD, **extra})


def accounts(email):
    with get_db() as db:
        return db.execute("SELECT COUNT(*) FROM users WHERE email = ?", (email,)).fetchone()[0]


def wrong(code):
    return "000000" if code != "000000" else "111111"


@pytest.fixture
def verify(monkeypatch):
    monkeypatch.setattr(settings, "REQUIRE_EMAIL_CODE", "1")


# ---------------- Email kodi ----------------
def test_account_is_created_only_after_the_email_code(verify):
    c, data = TestClient(app), body()
    first = register(c, data)
    assert first.status_code == 202 and first.json()["verify"] is True
    assert accounts(data["email"]) == 0 and settings.COOKIE_NAME not in c.cookies
    code = first.json()["dev_code"]
    assert register(c, {**data, "code": wrong(code)}).status_code == 400 and accounts(data["email"]) == 0
    done = register(c, {**data, "code": code})
    assert done.status_code == 201 and done.json()["user"]["email_verified"] is True
    assert settings.COOKIE_NAME in c.cookies


def test_code_locks_after_five_wrong_tries(verify):
    c, data = TestClient(app), body()
    code = register(c, data).json()["dev_code"]
    for _ in range(5):
        assert register(c, {**data, "code": wrong(code)}).status_code == 400
    assert register(c, {**data, "code": code}).status_code == 400 and accounts(data["email"]) == 0


def test_code_belongs_to_one_email(verify):
    c, data = TestClient(app), body()
    code = register(c, data).json()["dev_code"]
    other = body()
    register(c, other)
    assert register(c, {**other, "code": code}).status_code == 400 or accounts(data["email"]) == 0
    assert accounts(data["email"]) == 0


def test_asking_for_a_new_code_is_limited(verify):
    c, data = TestClient(app), body()
    assert register(c, data).status_code == 202
    assert register(c, data).status_code == 429


def test_no_code_is_sent_to_a_taken_email(monkeypatch):
    _, u = make_user()
    monkeypatch.setattr(settings, "REQUIRE_EMAIL_CODE", "1")
    r = register(TestClient(app), body(email=u["email"]))
    assert r.status_code == 409
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM codes WHERE purpose = 'signup' AND target = ?", (u["email"],)).fetchone()[0] == 0


def test_code_is_emailed_and_not_returned_when_email_is_configured(verify, monkeypatch):
    sent = []
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.invalid")
    monkeypatch.setattr(channels, "send_email", lambda to, subject, text: sent.append((to, text)) or True)
    data = body()
    r = register(TestClient(app), data)
    assert r.status_code == 202 and "dev_code" not in r.json() and r.json()["sent"] is True
    assert sent and sent[0][0] == data["email"]


def test_no_code_is_asked_when_email_is_not_configured():
    r = register(TestClient(app), body())
    assert r.status_code == 201 and r.json()["user"]["email_verified"] is False


# ---------------- Meni eslab qol ----------------
def auth_cookie(response):
    return next(h for h in response.headers.get_list("set-cookie") if h.startswith(settings.COOKIE_NAME + "="))


def lifetime_hours(cookie):
    token = cookie.split("=", 1)[1].split(";", 1)[0]
    claims = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    return (claims["exp"] - claims["iat"]) / 3600


def test_remember_me_decides_how_long_a_login_lasts():
    _, u = make_user()
    long, short = auth_cookie(login(u["email"])), auth_cookie(login(u["email"], remember=False))
    assert f"max-age={settings.TOKEN_TTL_HOURS * 3600}" in long.lower() and lifetime_hours(long) == settings.TOKEN_TTL_HOURS
    assert "max-age" not in short.lower() and "expires" not in short.lower() and lifetime_hours(short) == 12
    assert "httponly" in short.lower() and "samesite=lax" in short.lower()


# ---------------- Sessiyalar ----------------
def test_expired_sessions_are_not_listed():
    client, u = make_user()
    login(u["email"], remember=False)
    login(u["email"])
    assert len(client.get("/api/account/sessions").json()["items"]) == 3
    with get_db() as db:
        ids = [r["id"] for r in db.execute("SELECT id FROM sessions WHERE user_id = ? ORDER BY rowid", (u["id"],)).fetchall()]
        db.execute("UPDATE sessions SET expires_at = datetime('now', '-1 hour') WHERE id = ?", (ids[1],))
        db.execute("UPDATE sessions SET expires_at = NULL, created_at = datetime('now', '-30 days') WHERE id = ?", (ids[2],))     # eski yozuv
    assert [s["current"] for s in client.get("/api/account/sessions").json()["items"]] == [True]


def test_an_old_database_gets_the_new_session_column(tmp_path, monkeypatch):
    old = tmp_path / "old.db"
    con = sqlite3.connect(old)
    con.execute("CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, ip TEXT, user_agent TEXT, "
                "created_at TEXT NOT NULL DEFAULT (datetime('now')), last_seen TEXT NOT NULL DEFAULT (datetime('now')), revoked_at TEXT)")
    con.close()
    monkeypatch.setattr(settings, "DB_PATH", old)
    init_db()
    init_db()      # ikkinchi marta ham xato bermaydi
    con = sqlite3.connect(old)
    assert "expires_at" in [r[1] for r in con.execute("PRAGMA table_info(sessions)")]
    con.close()


# ---------------- Parol qoidalari ----------------
@pytest.mark.parametrize("password", ["Password1", "Qwerty123", "Aa123456", "Saranjom2026", "P@ssw0rd"])
def test_well_known_passwords_are_refused(password):
    assert register(TestClient(app), body(password=password)).status_code == 422


def test_password_may_not_contain_the_email_name():
    data = body(email="dilshodbek@t.uz", password="Dilshodbek7")
    assert register(TestClient(app), data).status_code == 422
    client, u = make_user()
    name = u["email"].split("@")[0].capitalize()
    r = client.post("/api/account/password", headers=H, json={"current": PASSWORD, "new": f"{name}-A7"})
    assert r.status_code == 422


# ---------------- Supabase Auth nusxasi ----------------
def test_unverified_emails_are_not_marked_confirmed_in_supabase(monkeypatch):
    sent = []
    monkeypatch.setattr(usersync, "_auth_req", lambda method, path, data=None: sent.append(data) if method == "POST" else {"users": []})
    monkeypatch.setattr(usersync, "_auth_known", set())
    base = {"full_name": "A", "role": "customer", "deleted_at": None}
    usersync._sync_auth([{**base, "id": 1, "email": "a@t.uz", "email_verified": False}, {**base, "id": 2, "email": "b@t.uz", "email_verified": True}])
    assert [d["email_confirm"] for d in sent] == [False, True]


# ---------------- Ochiq sessiyadan parol taxmin qilish ----------------
@pytest.mark.parametrize("path,payload", [("/api/account/password", {"new": "Yangi-Parol-2026"}), ("/api/account/delete", {})], ids=["change", "delete"])
def test_guessing_the_current_password_is_limited(path, payload):
    client, _ = make_user()
    field = "current" if path.endswith("password") and "new" in payload else "password"
    codes = [client.post(path, headers=H, json={**payload, field: f"Notogri-Parol-{i}"}).status_code for i in range(25)]
    assert codes[0] == 403 and codes[-1] == 429
