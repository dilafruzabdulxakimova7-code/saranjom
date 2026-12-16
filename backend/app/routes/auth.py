"""Ro'yxatdan o'tish, kirish, profil, parol, sessiyalar."""
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone

from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

from .. import channels
from ..config import settings
from ..db import get_db, one, rows
from ..i18n import tr
from ..schemas import (DeleteAccountIn, ForgotIn, LoginIn, PasswordIn, ProfileIn, RegisterIn, ResetIn)
from ..security import (account_limiter, burn_time, clear_auth_cookie, client_ip, code_limiter, create_session, current_user_or_none,
                        forgot_limiter, hash_code, hash_password, login_limiter, new_code, normalize_phone, password_problem,
                        register_limiter, require, revoke_user_sessions, set_auth_cookie, verify_password)
from ..utils import audit, notify_admins, ok, parse_body, path_int

BAD_LOGIN = "Email/telefon yoki parol noto'g'ri"


def _public_user(db, user: dict) -> dict:
    out = {k: user[k] for k in ("id", "full_name", "email", "phone", "role", "lang", "email_verified", "is_demo", "created_at")}
    out["email_verified"] = bool(out["email_verified"])
    out["is_demo"] = bool(out["is_demo"])
    if user["role"] == "cleaner":
        cp = one(db.execute("SELECT status, reject_reason, is_available, show_publicly, bio, experience_years FROM cleaner_profiles WHERE user_id = ?", (user["id"],)))
        if cp:
            cp["areas"] = [r["area_id"] for r in db.execute("SELECT area_id FROM cleaner_areas WHERE user_id = ?", (user["id"],)).fetchall()]
        out["cleaner"] = cp
    out["unread"] = db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0", (user["id"],)).fetchone()[0]
    return out


def _login_response(db, user: dict, request: Request, status: int = 200) -> JSONResponse:
    token = create_session(db, user["id"], user["role"], request)
    resp = JSONResponse({"user": _public_user(db, user)}, status_code=status)
    set_auth_cookie(resp, token)
    resp.set_cookie("lang", user["lang"], max_age=365 * 86400, samesite="lax", path="/")
    return resp


FIELDS = "id, full_name, email, phone, role, lang, is_active, email_verified, is_demo, created_at"


async def register(request: Request):
    if not register_limiter.hit(client_ip(request)):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    data = await parse_body(request, RegisterIn)
    problem = password_problem(data.password)
    if problem:
        raise HTTPException(422, problem)
    phone_norm = normalize_phone(data.phone) if data.phone else None
    if data.phone and not phone_norm:
        raise HTTPException(422, tr("Telefon raqami noto'g'ri. Namuna: +998 90 123 45 67"))
    try:
        with get_db(immediate=True) as db:
            cur = db.execute("INSERT INTO users (full_name, email, phone, phone_norm, password_hash, role, lang) VALUES (?, ?, ?, ?, ?, ?, ?)",
                             (data.full_name, data.email, data.phone, phone_norm, hash_password(data.password), data.role, data.lang))
            uid = cur.lastrowid
            if data.role == "cleaner":
                db.execute("INSERT INTO cleaner_profiles (user_id) VALUES (?)", (uid,))
                notify_admins(db, "application_new", "/#/admin/cleaners", name=data.full_name)
            user = one(db.execute(f"SELECT {FIELDS} FROM users WHERE id = ?", (uid,)))
            return _login_response(db, user, request, 201)
    except sqlite3.IntegrityError as e:
        msg = str(e)
        if "phone" in msg:
            raise HTTPException(409, tr("Bu telefon raqami bilan akkaunt mavjud"))
        raise HTTPException(409, tr("Bu email bilan akkaunt mavjud"))


async def login(request: Request):
    ip = client_ip(request)
    if not login_limiter.hit(ip):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    data = await parse_body(request, LoginIn)
    ident = data.login.strip().lower()
    if not account_limiter.hit(ident):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    phone = normalize_phone(data.login) if "@" not in data.login else None
    with get_db() as db:
        if "@" in data.login:
            row = one(db.execute("SELECT * FROM users WHERE email = ? AND deleted_at IS NULL", (ident,)))
        else:
            row = one(db.execute("SELECT * FROM users WHERE phone_norm = ? AND deleted_at IS NULL", (phone,))) if phone else None
        if not row:
            burn_time()
            raise HTTPException(401, tr(BAD_LOGIN))
        if not verify_password(data.password, row["password_hash"]):
            raise HTTPException(401, tr(BAD_LOGIN))
        if not row["is_active"]:
            raise HTTPException(403, tr("Akkaunt bloklangan. Administrator bilan bog'laning"))
        login_limiter.reset(ip)
        account_limiter.reset(ident)
        user = {k: row[k] for k in FIELDS.replace(" ", "").split(",")}
        return _login_response(db, user, request)


async def logout(request: Request):
    user = current_user_or_none(request)
    resp = JSONResponse({"ok": True})
    if user:
        with get_db() as db:
            db.execute("UPDATE sessions SET revoked_at = datetime('now') WHERE id = ?", (user["session_id"],))
    clear_auth_cookie(resp)
    return resp


@require()
async def me(request: Request):
    with get_db() as db:
        return ok({"user": _public_user(db, request.state.user)})


async def me_optional(request: Request):
    """Mehmon uchun 200 + user: null (brauzer konsolida 401 xatosi chiqmasligi uchun)."""
    user = current_user_or_none(request)
    if not user:
        return ok({"user": None})
    with get_db() as db:
        return ok({"user": _public_user(db, user)})


@require()
async def update_profile(request: Request):
    user = request.state.user
    data = await parse_body(request, ProfileIn)
    sets, params = [], []
    if data.full_name is not None:
        sets.append("full_name = ?"); params.append(data.full_name)
    if data.phone is not None:
        norm = normalize_phone(data.phone) if data.phone else None
        if data.phone and not norm:
            raise HTTPException(422, tr("Telefon raqami noto'g'ri. Namuna: +998 90 123 45 67"))
        sets += ["phone = ?", "phone_norm = ?"]; params += [data.phone or None, norm]
    if data.lang is not None:
        sets.append("lang = ?"); params.append(data.lang)
    if not sets:
        raise HTTPException(422, tr("O'zgartirish uchun maydon berilmagan"))
    try:
        with get_db() as db:
            db.execute(f"UPDATE users SET {', '.join(sets)} WHERE id = ?", (*params, user["id"]))
            fresh = one(db.execute(f"SELECT {FIELDS} FROM users WHERE id = ?", (user["id"],)))
            resp = JSONResponse({"user": _public_user(db, fresh)})
    except sqlite3.IntegrityError:
        raise HTTPException(409, tr("Bu telefon raqami bilan akkaunt mavjud"))
    if data.lang:
        resp.set_cookie("lang", data.lang, max_age=365 * 86400, samesite="lax", path="/")
    return resp


@require()
async def change_password(request: Request):
    user = request.state.user
    data = await parse_body(request, PasswordIn)
    with get_db() as db:
        row = one(db.execute("SELECT password_hash FROM users WHERE id = ?", (user["id"],)))
        if not verify_password(data.current, row["password_hash"]):
            raise HTTPException(403, tr("Joriy parol noto'g'ri"))
        problem = password_problem(data.new)
        if problem:
            raise HTTPException(422, problem)
        db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(data.new), user["id"]))
        revoke_user_sessions(db, user["id"], except_sid=user["session_id"])
    return ok()


@require()
async def list_sessions(request: Request):
    user = request.state.user
    with get_db() as db:
        items = rows(db.execute("SELECT id, ip, user_agent, created_at, last_seen FROM sessions WHERE user_id = ? AND revoked_at IS NULL "
                                "ORDER BY last_seen DESC", (user["id"],)))
    for s in items:
        s["current"] = s["id"] == user["session_id"]
        s["id"] = s["id"][:16]
    return ok({"items": items})


@require()
async def revoke_session(request: Request):
    user = request.state.user
    short = request.path_params["sid"]
    with get_db() as db:
        full = db.execute("SELECT id FROM sessions WHERE user_id = ? AND substr(id, 1, 16) = ? AND revoked_at IS NULL", (user["id"], short)).fetchone()
        if not full:
            raise HTTPException(404, tr("Topilmadi"))
        db.execute("UPDATE sessions SET revoked_at = datetime('now') WHERE id = ?", (full["id"],))
    return ok()


@require()
async def logout_all(request: Request):
    user = request.state.user
    with get_db() as db:
        revoke_user_sessions(db, user["id"], except_sid=user["session_id"])
    return ok()


async def forgot(request: Request):
    """Javob akkaunt bor-yo'qligidan qat'i nazar bir xil."""
    if not forgot_limiter.hit(client_ip(request)):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    data = await parse_body(request, ForgotIn)
    result = {"ok": True, "sent": settings.email_enabled}
    if not settings.email_enabled and not settings.DEV_CODES:
        raise HTTPException(503, tr("Email yuborish sozlanmagan. Administrator bilan bog'laning"))
    with get_db(immediate=True) as db:
        user = one(db.execute("SELECT id, lang FROM users WHERE email = ? AND is_active = 1 AND deleted_at IS NULL", (data.email,)))
        if not user:
            burn_time()
            return ok(result)
        last = db.execute("SELECT created_at FROM codes WHERE purpose = 'reset' AND target = ? ORDER BY id DESC LIMIT 1", (data.email,)).fetchone()
        if last and (datetime.now(timezone.utc).replace(tzinfo=None) - datetime.fromisoformat(last["created_at"])).total_seconds() < settings.CODE_RESEND_SEC:
            raise HTTPException(429, tr("Yangi kodni {n} soniyadan keyin so'rang", n=settings.CODE_RESEND_SEC))
        code = new_code()
        db.execute("UPDATE codes SET used_at = datetime('now') WHERE purpose = 'reset' AND target = ? AND used_at IS NULL", (data.email,))
        expires = (datetime.now(timezone.utc) + timedelta(minutes=settings.CODE_TTL_MIN)).strftime("%Y-%m-%d %H:%M:%S")
        db.execute("INSERT INTO codes (purpose, target, code_hash, expires_at) VALUES ('reset', ?, ?, ?)", (data.email, hash_code(code, "reset", data.email), expires))
    delivered = channels.send_reset_code(data.email, code, user["lang"])
    result["sent"] = delivered
    if not delivered and settings.DEV_CODES:
        result["dev_code"] = code      # faqat dev/demo: email sozlanmagan
    return ok(result)


async def reset(request: Request):
    if not code_limiter.hit(client_ip(request)):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    data = await parse_body(request, ResetIn)
    problem = password_problem(data.password)
    if problem:
        raise HTTPException(422, problem)
    bad = HTTPException(400, tr("Kod noto'g'ri yoki muddati o'tgan"))
    with get_db(immediate=True) as db:
        c = one(db.execute("SELECT * FROM codes WHERE purpose = 'reset' AND target = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1", (data.email,)))
        if not c:
            raise bad
        # Urinish tranzaksiya bekor bo'lsa ham hisoblanishi uchun darhol yoziladi
        db.execute("UPDATE codes SET attempts = attempts + 1 WHERE id = ?", (c["id"],))
        expired = c["expires_at"] < datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        if expired or c["attempts"] >= settings.CODE_MAX_ATTEMPTS or c["code_hash"] != hash_code(data.code, "reset", data.email):
            db.execute("COMMIT"); db.execute("BEGIN IMMEDIATE")
            raise bad
        user = one(db.execute("SELECT id FROM users WHERE email = ? AND is_active = 1 AND deleted_at IS NULL", (data.email,)))
        if not user:
            raise bad
        db.execute("UPDATE codes SET used_at = datetime('now') WHERE id = ?", (c["id"],))
        db.execute("UPDATE users SET password_hash = ?, email_verified = 1 WHERE id = ?", (hash_password(data.password), user["id"]))
        revoke_user_sessions(db, user["id"])
    return ok()


@require()
async def delete_account(request: Request):
    user = request.state.user
    data = await parse_body(request, DeleteAccountIn)
    with get_db(immediate=True) as db:
        row = one(db.execute("SELECT password_hash FROM users WHERE id = ?", (user["id"],)))
        if not verify_password(data.password, row["password_hash"]):
            raise HTTPException(403, tr("Joriy parol noto'g'ri"))
        if user["role"] == "admin":
            raise HTTPException(403, tr("Administrator akkauntini o'chirib bo'lmaydi"))
        active = db.execute("SELECT COUNT(*) FROM bookings WHERE status IN ('pending', 'accepted', 'in_progress') AND (customer_id = ? OR cleaner_id = ?)",
                            (user["id"], user["id"])).fetchone()[0]
        if active:
            raise HTTPException(409, tr("Faol buyurtmalar bor. Avval ularni yakunlang yoki bekor qiling"))
        # Buyurtma tarixi (moliyaviy yozuvlar) saqlanadi, shaxsiy ma'lumotlar anonimlashtiriladi
        anon = f"deleted-{user['id']}-{secrets.token_hex(4)}@deleted.invalid"
        db.execute("UPDATE users SET full_name = ?, email = ?, phone = NULL, phone_norm = NULL, password_hash = ?, is_active = 0, deleted_at = datetime('now') WHERE id = ?",
                   (tr("O'chirilgan foydalanuvchi"), anon, hash_password(secrets.token_urlsafe(24)), user["id"]))
        db.execute("DELETE FROM addresses WHERE user_id = ?", (user["id"],))
        db.execute("DELETE FROM cleaner_areas WHERE user_id = ?", (user["id"],))
        revoke_user_sessions(db, user["id"])
        audit(db, request, "account_deleted", "user", user["id"])
    resp = JSONResponse({"ok": True})
    clear_auth_cookie(resp)
    return resp


routes = [
    Route("/api/auth/register", register, methods=["POST"]),
    Route("/api/auth/login", login, methods=["POST"]),
    Route("/api/auth/logout", logout, methods=["POST"]),
    Route("/api/auth/me", me_optional, methods=["GET"]),
    Route("/api/auth/forgot", forgot, methods=["POST"]),
    Route("/api/auth/reset", reset, methods=["POST"]),
    Route("/api/account/profile", update_profile, methods=["PATCH"]),
    Route("/api/account/password", change_password, methods=["POST"]),
    Route("/api/account/sessions", list_sessions, methods=["GET"]),
    Route("/api/account/sessions/logout-all", logout_all, methods=["POST"]),
    Route("/api/account/sessions/{sid}", revoke_session, methods=["DELETE"]),
    Route("/api/account/delete", delete_account, methods=["POST"]),
]
