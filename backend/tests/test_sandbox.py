"""Demo qum maydoni: productionda demo hisoblar asosiy bazadan ALOHIDA bazada yashaydi.
Hamma biladigan demo parol bilan kirgan odam faqat o'sha o'yin bazasini ko'radi va o'zgartiradi."""
import pytest
from starlette.testclient import TestClient

from app import sandbox
from app.config import PUBLISHED_DEMO_PASSWORD as PUBLISHED, settings
from app.db import get_db
from app.main import app
from app.security import hash_password

from .conftest import H, PASSWORD, add_address, book, make_user


@pytest.fixture()
def demo_site(monkeypatch, tmp_path):
    """Productionga o'xshash sozlama: demo rejim + qum maydoni, test to'lov kartasi odatdagidek o'chiq."""
    monkeypatch.setattr(settings, "DEMO_MODE", True)
    monkeypatch.setattr(settings, "DEMO_SANDBOX", True)
    monkeypatch.setattr(settings, "DEMO_DB_PATH", tmp_path / "demo" / "demo.db")
    monkeypatch.setattr(settings, "DEMO_UPLOAD_DIR", tmp_path / "demo" / "uploads")
    monkeypatch.setattr(settings, "PAYMENT_TEST_MODE", False)
    monkeypatch.setattr(settings, "COOKIE_SECURE", False)           # TestClient http'da ishlaydi
    sandbox.rebuild()
    return sandbox


def _demo_client(email: str = "admin@saranjom.uz") -> TestClient:
    c = TestClient(app)
    r = c.post("/api/auth/login", headers=H, json={"login": email, "password": PUBLISHED})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["is_demo"] is True
    return c


def _real_count(sql: str, *params) -> int:
    with get_db() as db:
        return db.execute(sql, params).fetchone()[0]


def test_the_published_password_opens_the_sandbox_not_the_real_database(demo_site):
    make_user("customer")                                                 # asosiy bazada haqiqiy foydalanuvchi bor
    c = _demo_client("admin@saranjom.uz")
    emails = [u["email"] for u in c.get("/api/admin/users").json()["items"]]
    assert "malika@saranjom.uz" in emails and len(emails) >= 10
    assert not any(e.endswith("@t.uz") for e in emails)                    # haqiqiy foydalanuvchilar ko'rinmaydi
    assert _real_count("SELECT COUNT(*) FROM users WHERE email = 'admin@saranjom.uz'") == 0     # asosiy bazada demo hisob yaratilmagan


def test_whatever_a_demo_visitor_does_stays_in_the_sandbox(demo_site):
    before = _real_count("SELECT COUNT(*) FROM bookings")
    c = _demo_client("malika@saranjom.uz")
    address = c.get("/api/addresses").json()["items"][0]["id"]
    mine = len(c.get("/api/bookings").json()["items"])
    assert book(c, address).status_code == 201
    assert len(c.get("/api/bookings").json()["items"]) == mine + 1
    assert _real_count("SELECT COUNT(*) FROM bookings") == before


def test_a_real_account_with_the_same_email_still_signs_in_to_the_real_database(demo_site):
    with get_db() as db:
        db.execute("DELETE FROM users WHERE email = 'admin@saranjom.uz'")
        db.execute("INSERT INTO users (full_name, email, password_hash, role) VALUES ('Haqiqiy admin', 'admin@saranjom.uz', ?, 'admin')", (hash_password(PASSWORD),))
    try:
        real = TestClient(app)
        r = real.post("/api/auth/login", headers=H, json={"login": "admin@saranjom.uz", "password": PASSWORD})
        assert r.status_code == 200 and r.json()["user"]["is_demo"] is False
        assert TestClient(app).post("/api/auth/login", headers=H, json={"login": "admin@saranjom.uz", "password": "boshqa-Parol-1"}).status_code == 401
        assert _demo_client("admin@saranjom.uz").get("/api/auth/me").json()["user"]["full_name"] == "Administrator"
    finally:
        with get_db() as db:
            db.execute("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email = 'admin@saranjom.uz')")
            db.execute("DELETE FROM users WHERE email = 'admin@saranjom.uz'")


def test_nobody_can_ruin_the_shared_demo_accounts(demo_site):
    for email in ("malika@saranjom.uz", "nodira@saranjom.uz"):
        c = _demo_client(email)
        assert c.post("/api/account/password", headers=H, json={"current": PUBLISHED, "new": "Yangi-Parol-2027"}).status_code == 403
        assert c.post("/api/account/delete", headers=H, json={"password": PUBLISHED}).status_code == 403
        assert TestClient(app).post("/api/auth/login", headers=H, json={"login": email, "password": PUBLISHED}).status_code == 200


def test_only_the_sandbox_gets_the_test_card_and_the_walking_demo(demo_site):
    real, _ = make_user("customer")
    assert real.get("/api/catalog").json()["payments"]["test_card"] is False
    address = add_address(real)
    assert book(real, address, payment_method="test_card").status_code in (400, 403, 422)
    c = _demo_client("malika@saranjom.uz")
    assert c.get("/api/catalog").json()["payments"]["test_card"] is True
    assert book(c, c.get("/api/addresses").json()["items"][0]["id"], payment_method="test_card").status_code == 201


def test_the_login_page_gets_the_demo_accounts_from_the_server(demo_site, monkeypatch):
    demo = TestClient(app).get("/api/catalog").json()["demo"]
    assert demo["password"] == PUBLISHED
    roles = {a["role"] for a in demo["accounts"]}
    assert roles == {"customer", "cleaner", "admin"} and len(demo["accounts"]) == 11
    assert all(a["email"].endswith("@saranjom.uz") and a["name"] for a in demo["accounts"])
    monkeypatch.setattr(settings, "DEMO_SANDBOX", False)
    monkeypatch.setattr(settings, "ENV", "production")                    # productionda qum maydonisiz demo ko'rsatilmaydi
    assert TestClient(app).get("/api/catalog").json()["demo"] is False


def test_a_wrong_demo_password_is_treated_like_any_failed_login(demo_site):
    r = TestClient(app).post("/api/auth/login", headers=H, json={"login": "malika@saranjom.uz", "password": "noto'g'ri-Parol-1"})
    assert r.status_code == 401


def test_demo_sign_ins_do_not_use_up_the_attempts_of_real_visitors(demo_site):
    """Hamma bitta IP'dan kirganda (proksi) demo kirish boshqalarning urinishlarini yeb qo'ymasligi kerak."""
    from app.security import login_limiter
    for _ in range(settings.LOGIN_ATTEMPTS + 2):
        login_limiter.hit("testclient")
    try:
        assert login_limiter.blocked("testclient")
        assert TestClient(app).post("/api/auth/login", headers=H, json={"login": "jasur@saranjom.uz", "password": PUBLISHED}).status_code == 200
    finally:
        login_limiter._hits.pop("testclient", None)


def test_sessions_do_not_survive_a_rebuild_and_a_busy_sandbox_is_left_alone(demo_site):
    c = _demo_client("admin@saranjom.uz")
    with sandbox.enter(), get_db() as db:
        db.execute("DELETE FROM complaints")
    sandbox.touch()                                                       # hozir kimdir ishlayapti
    sandbox._built_at -= 10 * 3600
    sandbox.maintain()
    with sandbox.enter(), get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM complaints").fetchone()[0] == 0     # band: tegilmadi
    sandbox._last_used -= 3600                                            # endi hech kim yo'q
    sandbox.maintain()
    with sandbox.enter(), get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM complaints").fetchone()[0] >= 1     # toza nusxa tiklandi
    assert c.get("/api/admin/users").status_code == 401                     # eski sessiya yaroqsiz


def test_the_sandbox_never_sends_email_or_talks_to_the_cloud(demo_site, monkeypatch):
    from app import channels, documents, persist
    monkeypatch.setattr(settings, "EMAIL_RELAY_URL", "http://relay.invalid")
    monkeypatch.setattr(channels, "_relay", lambda *a: (_ for _ in ()).throw(AssertionError("email yuborilmasligi kerak")))
    with sandbox.enter():
        assert channels.send_email("malika@saranjom.uz", "x", "y") is False
        monkeypatch.setattr(persist, "enabled", lambda: True)
        monkeypatch.setattr(persist, "upload", lambda *a: (_ for _ in ()).throw(AssertionError("bulutga yuklanmasligi kerak")))
        name = documents.save(1, b"\xff\xd8\xff" + b"0" * 10, "image/jpeg")
        assert (settings.DEMO_UPLOAD_DIR / "docs" / name).is_file()


def test_the_demo_login_is_rate_limited_per_address(demo_site):
    from app.routes import auth
    for _ in range(100):
        auth.demo_limiter.hit("testclient")
    try:
        assert TestClient(app).post("/api/auth/login", headers=H, json={"login": "malika@saranjom.uz", "password": PUBLISHED}).status_code == 429
    finally:
        auth.demo_limiter._hits.pop("testclient", None)


# ---------------- Render orqasidagi mijoz IP'si ----------------
def _req(headers, peer="172.16.0.9"):
    from types import SimpleNamespace
    return SimpleNamespace(headers=headers, client=SimpleNamespace(host=peer))


def test_the_client_ip_header_set_by_the_edge_beats_counting_hops(monkeypatch):
    """Render oldida Cloudflare turadi: X-Forwarded-For oxirida mijoz emas, Cloudflare chekkasi bo'lishi mumkin
    (hamma foydalanuvchi bitta IP bo'lib qolib, kirish chegarasi hammani birdan bloklaydi)."""
    from app.security import client_ip
    monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 1)
    monkeypatch.setattr(settings, "CLIENT_IP_HEADER", "cf-connecting-ip")
    both = {"cf-connecting-ip": "7.7.7.7", "x-forwarded-for": "6.6.6.6, 104.23.0.1"}
    assert client_ip(_req(both)) == "7.7.7.7"
    assert client_ip(_req({"x-forwarded-for": "6.6.6.6, 104.23.0.1"})) == "104.23.0.1"          # sarlavha yo'q: eski usul
    assert client_ip(_req({"cf-connecting-ip": "<script>", "x-forwarded-for": "6.6.6.6, 9.9.9.9"})) == "9.9.9.9"
    monkeypatch.setattr(settings, "TRUSTED_PROXY_HOPS", 0)
    assert client_ip(_req(both)) == "172.16.0.9"                                                  # proksisiz muhitda sarlavhaga ishonilmaydi


def test_the_catalog_tells_the_page_when_the_walking_demo_is_available(demo_site, monkeypatch):
    """«Demo yurish» tugmasi faqat demo seansda chiqadi: haqiqiy tozalovchida server baribir rad etardi."""
    monkeypatch.setattr(settings, "ENV", "production")
    assert TestClient(app).get("/api/catalog").json()["demo_tools"] is False
    real, _ = make_user("cleaner")
    assert real.get("/api/catalog").json()["demo_tools"] is False
    assert _demo_client("sardor@saranjom.uz").get("/api/catalog").json()["demo_tools"] is True


def test_the_catalog_says_which_database_it_came_from(demo_site):
    """Sahifa kirgandan keyin katalogni qayta yuklashi uchun: demo seansning katalogi demo bazadan, mehmonniki asosiy bazadan."""
    assert TestClient(app).get("/api/catalog").json()["sandbox"] is False
    assert _demo_client("malika@saranjom.uz").get("/api/catalog").json()["sandbox"] is True
