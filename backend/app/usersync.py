"""Foydalanuvchilar ro'yxatini Supabase jadvaliga (public.users_view) nusxalash — Supabase panelida KO'RISH uchun.

Asosiy baza SQLite'da qoladi; bu faqat bir tomonlama nusxa. Parol xeshi NUSXALANMAYDI.
Jadvalni bir marta yaratish: backend/scripts/supabase_users.sql (Supabase > SQL Editor).
Authentication > Users ro'yxatiga ham (parolsiz, xatsiz) yaratiladi; mavjudlari o'zgartirilmaydi.
"""
import hashlib
import json
import logging
import threading
import urllib.error
import urllib.request

from .config import settings
from .db import get_db
from .persist import supabase_headers

log = logging.getLogger("saranjom.usersync")
_stop = threading.Event()
_state = {"sig": None, "last_ok": None, "last_error": None, "count": 0}
_lock = threading.Lock()
_auth_known: set | None = None


def enabled() -> bool:
    return bool(settings.SUPABASE_URL and settings.SUPABASE_SERVICE_KEY)


def _ts(v):
    if not v:
        return None
    s = str(v).replace(" ", "T")
    return s if s.endswith("Z") or "+" in s[10:] else s + "Z"


def _rows() -> list[dict]:
    with get_db() as db:
        out = []
        for r in db.execute("SELECT id, full_name, email, phone, phone_norm, role, lang, is_active, email_verified, is_demo, created_at, deleted_at FROM users ORDER BY id"):
            out.append({"id": r["id"], "full_name": r["full_name"], "email": r["email"], "phone": r["phone"] or None, "phone_norm": r["phone_norm"],
                        "role": r["role"], "lang": r["lang"], "is_active": bool(r["is_active"]), "email_verified": bool(r["email_verified"]),
                        "is_demo": bool(r["is_demo"]), "created_at": _ts(r["created_at"]), "deleted_at": _ts(r["deleted_at"])})
        return out


def _post(rows: list[dict]) -> None:
    headers = supabase_headers({"Content-Type": "application/json", "Prefer": "resolution=merge-duplicates,return=minimal"})
    req = urllib.request.Request(f"{settings.SUPABASE_URL}/rest/v1/users_view?on_conflict=id", data=json.dumps(rows).encode(), method="POST", headers=headers)
    urllib.request.urlopen(req, timeout=30).read()


def _auth_req(method: str, path: str, body: dict | None = None):
    headers = supabase_headers({"Content-Type": "application/json"})
    req = urllib.request.Request(f"{settings.SUPABASE_URL}/auth/v1/{path}", data=json.dumps(body).encode() if body is not None else None, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as r:
        raw = r.read()
    return json.loads(raw) if raw else {}


def _sync_auth(rows: list[dict]) -> None:
    global _auth_known
    if _auth_known is None:
        known, page = set(), 1
        while True:
            res = _auth_req("GET", f"admin/users?page={page}&per_page=1000")
            users = res.get("users", []) if isinstance(res, dict) else []
            known.update((u.get("email") or "").lower() for u in users)
            if len(users) < 1000:
                break
            page += 1
        _auth_known = known
    for r in rows:
        em = (r["email"] or "").strip().lower()
        if not em or r["deleted_at"] or em in _auth_known or em.endswith(".invalid"):
            continue
        try:
            _auth_req("POST", "admin/users", {"email": em, "email_confirm": bool(r.get("email_verified")),
                                              "user_metadata": {"full_name": r["full_name"], "saranjom_id": r["id"], "role": r["role"]}})
        except urllib.error.HTTPError as e:
            if e.code != 422:
                raise
        _auth_known.add(em)


def sync_now(force: bool = False) -> bool:
    if not enabled():
        return False
    with _lock:
        try:
            rows = _rows()
            sig = hashlib.sha256(json.dumps(rows, sort_keys=True).encode()).hexdigest()
            if not force and sig == _state["sig"]:
                return True
            for i in range(0, len(rows), 500):
                _post(rows[i:i + 500])
            try:
                _sync_auth(rows)
            except Exception as e:  # noqa: BLE001 — Auth xatosi jadval nusxasiga xalaqit bermasin
                log.warning("Auth ro'yxatiga qo'shishda xato: %s", type(e).__name__)
            _state.update(sig=sig, last_ok=True, last_error=None, count=len(rows))
            return True
        except urllib.error.HTTPError as e:
            hint = " — jadval yo'q: backend/scripts/supabase_users.sql ni Supabase SQL Editor'da ishga tushiring" if e.code == 404 else ""
            _state["last_error"] = f"HTTP {e.code}{hint}"
            log.warning("Users sinxronizatsiyasi xato: HTTP %s%s", e.code, hint)
            return False
        except Exception as e:  # noqa: BLE001
            _state["last_error"] = type(e).__name__
            log.warning("Users sinxronizatsiyasi xato: %s", type(e).__name__)
            return False


def _loop():
    while not _stop.wait(max(10, settings.USERS_SYNC_SEC)):
        sync_now()


def start() -> None:
    if enabled():
        threading.Thread(target=sync_now, kwargs={"force": True}, name="users-sync-first", daemon=True).start()
        threading.Thread(target=_loop, name="users-sync", daemon=True).start()


def stop() -> None:
    _stop.set()
    sync_now()


def status() -> dict:
    return {"enabled": enabled(), "last_ok": _state["last_ok"], "last_error": _state["last_error"], "count": _state["count"]}
