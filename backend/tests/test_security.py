"""Audit'da topilgan xavfsizlik kamchiliklari uchun testlar."""
import asyncio
import io
import sqlite3
import urllib.error

import pytest
from starlette.testclient import TestClient

import app.main as main
import app.persist as persist
import app.routes.auth as auth
from app.config import settings
from app.db import get_db
from app.main import app
from app.security import hash_password

from .conftest import H, PASSWORD, add_address, book, make_user

PUBLISHED = "Saranjom-2026"      # README va kodda ochiq yozilgan demo parol


@pytest.fixture(autouse=True)
def _fresh_login_budget():
    """Bu fayldagi testlar ko'p marta xato kirishni sinaydi: umumiy IP hisobi keyingi fayllarga o'tib qolmasin."""
    from app.security import login_limiter
    login_limiter._hits.clear()
    yield
    login_limiter._hits.clear()


def _demo_user(email: str, role: str, password: str = PUBLISHED) -> int:
    with get_db() as db:
        return db.execute("INSERT INTO users (full_name, email, password_hash, role, is_demo) VALUES ('Demo', ?, ?, ?, 1)",
                          (email, hash_password(password), role)).lastrowid


def _login(email: str, password: str):
    return TestClient(app).post("/api/auth/login", headers=H, json={"login": email, "password": password})


# ---------------- Productionda ochiq parolli demo hisoblar ----------------
def test_production_locks_demo_accounts_that_still_use_the_published_password(monkeypatch):
    _demo_user("lock-admin@demo.uz", "admin")
    _demo_user("kept-admin@demo.uz", "admin", "Shaxsiy-Parol-77")
    session = TestClient(app)
    assert session.post("/api/auth/login", headers=H, json={"login": "lock-admin@demo.uz", "password": PUBLISHED}).status_code == 200
    monkeypatch.setattr(settings, "ENV", "production")
    main.lock_published_demo_accounts()
    assert _login("lock-admin@demo.uz", PUBLISHED).status_code == 403
    assert session.get("/api/admin/users").status_code == 401            # ochiq sessiya ham yopildi
    assert _login("kept-admin@demo.uz", "Shaxsiy-Parol-77").status_code == 200


def test_development_keeps_demo_accounts(monkeypatch):
    _demo_user("dev-demo@demo.uz", "customer")
    monkeypatch.setattr(settings, "ENV", "development")
    main.lock_published_demo_accounts()
    assert _login("dev-demo@demo.uz", PUBLISHED).status_code == 200


def test_production_admin_env_password_replaces_the_published_one(monkeypatch):
    _demo_user("owner@demo.uz", "admin")
    monkeypatch.setattr(settings, "ENV", "production")
    monkeypatch.setattr(settings, "ADMIN_EMAILS", {"owner@demo.uz"})
    monkeypatch.setenv("ADMIN_PASSWORD", "Egasining-Paroli-91")
    main.lock_published_demo_accounts()
    main.ensure_admins()
    assert _login("owner@demo.uz", "Egasining-Paroli-91").status_code == 200
    assert _login("owner@demo.uz", PUBLISHED).status_code == 401


@pytest.mark.parametrize("env,seed_password,seeds", [
    ("production", "", False), ("production", PUBLISHED, False), ("production", "kuchsiz", False),
    ("production", "Shaxsiy-Demo-2031", True), ("development", "", True),
])
def test_demo_data_needs_a_private_password_in_production(monkeypatch, env, seed_password, seeds):
    from scripts import seed
    calls = []
    monkeypatch.setattr(seed, "seed", lambda *a, **k: calls.append(1))
    monkeypatch.setattr(settings, "ENV", env)
    monkeypatch.setenv("SEED_DEMO", "1")
    monkeypatch.setenv("SEED_PASSWORD", seed_password)
    main.seed_if_requested()
    assert bool(calls) is seeds


def test_production_never_advertises_demo_login(monkeypatch):
    monkeypatch.setattr(settings, "DEMO_MODE", True)
    monkeypatch.setattr(settings, "ENV", "production")
    monkeypatch.setattr(settings, "DEMO_SANDBOX", False)               # alohida demo bazasiz productionda demo hisoblar ko'rsatilmaydi
    assert TestClient(app).get("/api/catalog").json()["demo"] is False
    monkeypatch.setattr(settings, "ENV", "development")
    assert TestClient(app).get("/api/catalog").json()["demo"]["password"]


# ---------------- Zaxirani tiklash ----------------
@pytest.fixture
def storage(monkeypatch, tmp_path):
    """Soxta Supabase Storage: `get` — yuklab olishda nima bo'lishi, `uploads` — yuklangan narsalar."""
    box = {"get": b"", "uploads": []}

    def fake(method, path, data=None, ctype="application/json", extra=None, timeout=60):
        if method == "GET" and path.startswith("bucket/"):
            return b"{}"
        if method == "GET":
            if isinstance(box["get"], Exception):
                raise box["get"]
            return box["get"]
        box["uploads"].append(data)
        return b""

    monkeypatch.setattr(persist, "_req", fake)
    monkeypatch.setattr(persist, "RETRY_DELAYS", (0, 0))
    monkeypatch.setattr(persist, "_state", {"sig": None, "last_ok": None, "last_error": None, "uploads": 0, "ready": False})
    monkeypatch.setattr(settings, "SUPABASE_URL", "http://storage.invalid")
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "test-key")
    monkeypatch.setattr(settings, "DB_PATH", tmp_path / "restore.db")
    monkeypatch.setattr(settings, "DATA_DIR", tmp_path)
    return box


def _http_error(code: int, body: bytes):
    return urllib.error.HTTPError("u", code, "x", {}, io.BytesIO(body))


def _sqlite_bytes(tmp_path) -> bytes:
    p = tmp_path / "good.db"
    con = sqlite3.connect(p)
    con.execute("create table marker (x)")
    con.commit()
    con.close()
    return p.read_bytes()


@pytest.mark.parametrize("failure", [
    urllib.error.URLError("network down"),
    _http_error(400, b'{"statusCode":"403","error":"Unauthorized","message":"invalid signature"}'),
    _http_error(500, b"boom"),
])
def test_failed_restore_stops_startup_and_never_overwrites_the_backup(storage, failure):
    storage["get"] = failure
    with pytest.raises(RuntimeError):
        persist.restore()
    assert persist.backup_now(force=True) is False
    assert storage["uploads"] == []


def test_a_damaged_download_is_not_accepted(storage):
    storage["get"] = b"<html>maintenance</html>"
    with pytest.raises(RuntimeError):
        persist.restore()
    assert persist.backup_now(force=True) is False


@pytest.mark.parametrize("missing", [
    _http_error(404, b""), _http_error(400, b'{"statusCode":"404","error":"not_found","message":"Object not found"}'),
])
def test_missing_backup_starts_fresh_and_uploads(storage, missing):
    storage["get"] = missing
    persist.restore()
    sqlite3.connect(settings.DB_PATH).execute("create table t (x)").connection.commit()
    assert persist.backup_now() is True and len(storage["uploads"]) == 1


def test_good_backup_is_restored(storage, tmp_path):
    storage["get"] = _sqlite_bytes(tmp_path)
    persist.restore()
    con = sqlite3.connect(settings.DB_PATH)
    assert con.execute("select name from sqlite_master where name = 'marker'").fetchone()
    con.close()


# ---------------- Parol taxmin qilish ----------------
def test_phone_formatting_does_not_reset_the_per_account_limit(monkeypatch):
    _, user = make_user("customer")
    n = iter(range(10_000))
    monkeypatch.setattr(auth, "client_ip", lambda request: f"10.0.{next(n)}.1")      # har so'rov "yangi IP"
    digits = user["phone"]
    codes = [_login(digits + "-" * i, f"Xato-Parol-{i}").status_code for i in range(25)]
    assert 429 in codes, codes


def test_a_successful_login_does_not_refill_the_ip_failure_budget(monkeypatch):
    """O-07: o'z akkauntiga muvaffaqiyatli kirib turgan hujumchi boshqa akkauntlarni "sepib" (spray) cheksiz urinishi mumkin edi."""
    from app.security import login_limiter
    _, mine = make_user("customer")
    monkeypatch.setattr(auth, "client_ip", lambda request: "10.9.0.1")
    login_limiter.reset("10.9.0.1")
    for i in range(settings.LOGIN_ATTEMPTS - 1):
        assert _login(f"yoq-{i}@t.uz", "Xato-Parol-1").status_code == 401           # har bir email uchun bitta urinish: faqat IP chegarasi to'xtatadi
    assert _login(mine["email"], PASSWORD).status_code == 200                       # o'z akkaunti bilan kirdi
    after = [_login(f"yana-{i}@t.uz", "Xato-Parol-2").status_code for i in range(3)]
    assert 429 in after, after


def test_many_successful_logins_from_one_ip_are_never_throttled(monkeypatch):
    """Ofis yoki umumiy Wi-Fi ortidagi to'g'ri foydalanuvchilar bir-birini bloklamasligi kerak."""
    from app.security import login_limiter
    _, user = make_user("customer")
    monkeypatch.setattr(auth, "client_ip", lambda request: "10.9.0.2")
    login_limiter.reset("10.9.0.2")
    monkeypatch.setattr(auth.account_limiter, "limit", 1000)
    codes = [_login(user["email"], PASSWORD).status_code for _ in range(settings.LOGIN_ATTEMPTS * 3)]
    assert set(codes) == {200}, codes


def _req(xff=None, peer="172.16.0.9"):
    from types import SimpleNamespace
    return SimpleNamespace(headers={"x-forwarded-for": xff} if xff is not None else {}, client=SimpleNamespace(host=peer))


def test_client_ip_ignores_forwarded_header_unless_proxies_are_declared(monkeypatch):
    """O-01: mijoz yuborgan X-Forwarded-For'ga ishonilsa, hujumchi har so'rovda "yangi IP" bo'lib IP chegarasini aylanib o'tadi."""
    from app.security import client_ip
    monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 0)
    assert client_ip(_req("6.6.6.6")) == "172.16.0.9"


def test_client_ip_takes_the_entry_added_by_our_own_proxy(monkeypatch):
    from app.security import client_ip
    monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 1)
    assert client_ip(_req("6.6.6.6, 9.9.9.9")) == "9.9.9.9"                         # chapdagisi hujumchi yozgani, o'ngdagisini proksimiz qo'shgan
    assert client_ip(_req("9.9.9.9")) == "9.9.9.9"
    monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 2)
    assert client_ip(_req("6.6.6.6, 9.9.9.9, 10.0.0.1")) == "9.9.9.9"
    assert client_ip(_req("2001:db8::1, 10.0.0.1")) == "2001:db8::1"


def test_client_ip_falls_back_to_the_peer_when_the_header_cannot_be_trusted(monkeypatch):
    from app.security import client_ip
    monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 2)
    assert client_ip(_req("9.9.9.9")) == "172.16.0.9"                               # kutilganidan kam yozuv: proksi zanjiri to'liq emas
    assert client_ip(_req(None)) == "172.16.0.9"
    monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 1)
    assert client_ip(_req("6.6.6.6, <script>")) == "172.16.0.9"                     # IP emas


# ---------------- Parolni tiklash: akkaunt borligi sezilmasin ----------------
def test_forgot_answers_the_same_for_known_and_unknown_emails(monkeypatch):
    _, user = make_user("customer")
    monkeypatch.setattr(auth, "client_ip", lambda request: "10.7.0.1")
    monkeypatch.setattr(settings, "EMAIL_RELAY_URL", "http://relay.invalid")
    monkeypatch.setattr(auth.channels, "send_reset_code", lambda *a: False)         # xat ketmadi
    anon = TestClient(app)

    def ask(email):
        r = anon.post("/api/auth/forgot", headers=H, json={"email": email})
        return r.status_code, r.json()

    assert ask(user["email"]) == ask("hech-kim@t.uz")
    assert ask(user["email"]) == ask("hech-kim@t.uz")                               # ikkinchi urinish ham bir xil


def test_reset_email_is_sent_off_the_event_loop(monkeypatch):
    _, user = make_user("customer")
    seen = []

    def send(*args):
        try:
            asyncio.get_running_loop()
            seen.append("on the loop")
        except RuntimeError:
            seen.append("off the loop")
        return True

    monkeypatch.setattr(auth, "client_ip", lambda request: "10.7.0.2")
    monkeypatch.setattr(settings, "EMAIL_RELAY_URL", "http://relay.invalid")
    monkeypatch.setattr(auth.channels, "send_reset_code", send)
    assert TestClient(app).post("/api/auth/forgot", headers=H, json={"email": user["email"]}).status_code == 200
    assert seen == ["off the loop"]


# ---------------- Rollar ----------------
def test_cleaner_is_told_about_their_complaint_with_a_cleaner_link():
    cust, _ = make_user("customer")
    worker, w = make_user("cleaner")
    admin, _ = make_user("admin")
    bid = book(cust, add_address(cust), days=4).json()["booking"]["id"]
    assert worker.post(f"/api/bookings/{bid}/accept", headers=H).status_code == 200
    cid = worker.post(f"/api/bookings/{bid}/complaint", headers=H, json={"reason": "Mijoz eshikni ochmadi, kutdim."}).json()["id"]
    assert admin.post(f"/api/admin/complaints/{cid}", headers=H, json={"status": "resolved", "resolution": "Hal qilindi"}).status_code == 200
    links = [n["link"] for n in worker.get("/api/notifications").json()["items"] if n["type"] == "complaint_update"]
    assert links == [f"/#/cleaner/jobs/{bid}"]


def test_a_demoted_cleaner_disappears_from_public_list_and_offers():
    worker, w = make_user("cleaner")
    admin, _ = make_user("admin")
    with get_db() as db:
        db.execute("UPDATE cleaner_profiles SET show_publicly = 1 WHERE user_id = ?", (w["id"],))
    before = TestClient(app).get("/api/public/cleaners").json()["items"]
    assert admin.post(f"/api/admin/users/{w['id']}/role", headers=H, json={"role": "customer"}).status_code == 200
    after = TestClient(app).get("/api/public/cleaners").json()["items"]
    assert len(after) == len(before) - 1
    cust, _ = make_user("customer")
    assert book(cust, add_address(cust), days=5).status_code == 201
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND type = 'offer_new'", (w["id"],)).fetchone()[0] == 0


# ---------------- .env o'qish ----------------
def test_env_example_comments_do_not_become_values(monkeypatch, tmp_path):
    """.env.example'dan nusxa olinganda izoh matni qiymatga aylanib qolmasligi kerak (masalan SECRET_KEY)."""
    import os

    import app.config as config
    example = (config.ROOT_DIR / ".env.example").read_text(encoding="utf-8")
    (tmp_path / ".env").write_text(example + "QUOTED=\"parol # bilan\"\nHASH_INSIDE=ab#cd\n", encoding="utf-8")
    keys = [line.split("=", 1)[0].strip() for line in (tmp_path / ".env").read_text(encoding="utf-8").splitlines()
            if "=" in line and not line.startswith("#")]
    monkeypatch.setattr(os, "environ", {k: v for k, v in os.environ.items() if k not in keys})
    monkeypatch.setattr(config, "ROOT_DIR", tmp_path)
    config._load_dotenv()
    assert os.environ["SECRET_KEY"] == "" and os.environ["SUPABASE_SERVICE_KEY"] == ""
    assert os.environ["SEED_DEMO"] == "1" and os.environ["DEMO_MODE"] == "1"
    assert os.environ["QUOTED"] == "parol # bilan" and os.environ["HASH_INSIDE"] == "ab#cd"


# ---------------- DEMO_PASSWORD: productionda demo hisoblar shaxsiy parol bilan ishlaydi ----------------
def test_private_demo_password_opens_locked_demo_accounts_in_production(monkeypatch):
    _demo_user("priv-admin@demo.uz", "admin")
    monkeypatch.setattr(settings, "ENV", "production")
    main.lock_published_demo_accounts()
    assert _login("priv-admin@demo.uz", PUBLISHED).status_code == 403
    monkeypatch.setenv("DEMO_PASSWORD", "Demo-Shaxsiy-5531")
    main.apply_private_demo_password()
    main.lock_published_demo_accounts()
    assert _login("priv-admin@demo.uz", "Demo-Shaxsiy-5531").status_code == 200
    assert _login("priv-admin@demo.uz", PUBLISHED).status_code == 401


@pytest.mark.parametrize("bad", ["", "Qisqa-1Aa", PUBLISHED, "faqat-kichik-harflar-123"])
def test_weak_or_missing_demo_password_changes_nothing(monkeypatch, bad):
    email = f"weak{len(bad)}-demo@demo.uz"
    _demo_user(email, "customer")
    monkeypatch.setattr(settings, "ENV", "production")
    monkeypatch.setenv("DEMO_PASSWORD", bad)
    main.apply_private_demo_password()
    main.lock_published_demo_accounts()
    assert _login(email, PUBLISHED).status_code == 403


def test_demo_password_does_nothing_outside_production(monkeypatch):
    _demo_user("dev-priv@demo.uz", "customer")
    monkeypatch.setattr(settings, "ENV", "development")
    monkeypatch.setenv("DEMO_PASSWORD", "Demo-Shaxsiy-5531")
    main.apply_private_demo_password()
    assert _login("dev-priv@demo.uz", PUBLISHED).status_code == 200


def test_demo_password_leaves_real_accounts_and_manual_blocks_alone(monkeypatch):
    with get_db(immediate=True) as db:
        db.execute("INSERT INTO users (full_name, email, password_hash, role, is_demo) VALUES ('Real', 'real-person@x.uz', ?, 'customer', 0)",
                   (hash_password("Haqiqiy-Parol-71"),))
        db.execute("INSERT INTO users (full_name, email, password_hash, role, is_demo, is_active, block_reason) VALUES ('M', 'manual-block@demo.uz', ?, 'customer', 1, 0, 'Admin bloklagan')",
                   (hash_password(PUBLISHED),))
    monkeypatch.setattr(settings, "ENV", "production")
    monkeypatch.setenv("DEMO_PASSWORD", "Demo-Shaxsiy-5531")
    main.apply_private_demo_password()
    assert _login("real-person@x.uz", "Haqiqiy-Parol-71").status_code == 200
    assert _login("manual-block@demo.uz", "Demo-Shaxsiy-5531").status_code == 403
