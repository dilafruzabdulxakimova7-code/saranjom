import os
import sys
import tempfile
from pathlib import Path

_tmp = tempfile.mkdtemp(prefix="saranjom_test_")
os.environ["DATA_DIR"] = _tmp
os.environ["DB_PATH"] = str(Path(_tmp) / "test.db")
os.environ["UPLOAD_DIR"] = str(Path(_tmp) / "uploads")
os.environ["REGISTER_PER_HOUR"] = "100000"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-0123456789"
os.environ["APP_ENV"] = "development"
os.environ.pop("SUPABASE_URL", None)
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from starlette.testclient import TestClient  # noqa: E402

from app.db import get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.utils import fmt_dt, now_local  # noqa: E402
from datetime import timedelta  # noqa: E402

H = {"X-Requested-With": "fetch"}
PASSWORD = "Uzun-Parol-2026"
_n = {"i": 0}


@pytest.fixture(scope="session", autouse=True)
def _app():
    with TestClient(app) as c:
        yield c


def make_user(role: str = "customer", approved: bool = True, areas: tuple = (1, 2, 3)):
    """Yangi foydalanuvchi yaratadi va tizimga kiritadi. Qaytaradi: (client, user)."""
    _n["i"] += 1
    c = TestClient(app)
    email = f"{role}{_n['i']}@t.uz"
    if role == "admin":
        with get_db() as db:
            db.execute("INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", ("Admin Test", email, hash_password(PASSWORD)))
        r = c.post("/api/auth/login", json={"login": email, "password": PASSWORD}, headers=H)
    else:
        r = c.post("/api/auth/register", headers=H, json={"full_name": f"Test {role} {_n['i']}", "email": email, "phone": f"+99893{_n['i']:07d}",
                                                         "password": PASSWORD, "role": role, "accept_terms": True})
    assert r.status_code in (200, 201), r.text
    user = r.json()["user"]
    if role == "cleaner":
        with get_db() as db:
            db.execute("UPDATE cleaner_profiles SET status = ? WHERE user_id = ?", ("approved" if approved else "pending", user["id"]))
            for a in areas:
                db.execute("INSERT OR IGNORE INTO cleaner_areas (user_id, area_id) VALUES (?, ?)", (user["id"], a))
    return c, user


def add_address(c, area_id: int = 1) -> int:
    r = c.post("/api/addresses", headers=H, json={"label": "Uy", "area_id": area_id, "street": "Test ko'chasi 1", "apartment": "5"})
    assert r.status_code == 201, r.text
    return r.json()["item"]["id"]


def future(days: int = 2, hour: int = 10) -> tuple[str, str]:
    d = now_local() + timedelta(days=days)
    return d.strftime("%Y-%m-%d"), f"{hour:02d}:00"


def book(c, address_id: int, days: int = 2, hour: int = 10, **kw):
    date, time = future(days, hour)
    body = {"service_id": 1, "address_id": address_id, "rooms": 2, "bathrooms": 1, "extras": [], "date": date, "time": time}
    body.update(kw)
    return c.post("/api/bookings", headers=H, json=body)
