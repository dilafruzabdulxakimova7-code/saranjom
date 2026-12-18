"""Passkey (WebAuthn/FIDO2). Barmoq izi, yuz yoki PIN qurilmaning o'zida tekshiriladi:
serverga biometrik ma'lumot kelmaydi, faqat ochiq kalit saqlanadi va imzo tekshiriladi."""
import json
import logging
import secrets
import sqlite3
from urllib.parse import urlsplit

import webauthn
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.routing import Route
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url
from webauthn.helpers.structs import (AuthenticatorSelectionCriteria, PublicKeyCredentialDescriptor, ResidentKeyRequirement,
                                      UserVerificationRequirement)

from ..config import settings
from ..db import get_db, one, rows
from ..i18n import tr
from ..schemas import PasskeyIn, PasskeyLoginIn, PasskeyOptionsIn
from ..security import check_password, client_ip, passkey_limiter, require
from ..utils import audit, ok, parse_body, path_int
from .auth import FIELDS, _login_response

log = logging.getLogger("saranjom")

MAX_PASSKEYS = 10


def relying_party(request: Request) -> tuple[str, str]:
    """(rp_id, origin). Passkey aynan shu manzilga bog'lanadi: productionda faqat PUBLIC_URL (HTTPS)."""
    if settings.ENV != "production":
        origin = request.headers.get("origin", "")
        if urlsplit(origin).hostname == "localhost":
            return "localhost", origin
    url = urlsplit(settings.PUBLIC_URL)
    if url.hostname and (url.scheme == "https" or url.hostname == "localhost"):
        default_port = 443 if url.scheme == "https" else 80
        port = "" if url.port in (None, default_port) else f":{url.port}"
        return url.hostname, f"{url.scheme}://{url.hostname}{port}"
    raise HTTPException(503, tr("Passkey bu serverda sozlanmagan"))


def _new_challenge(db, purpose: str, user_id: int | None) -> tuple[str, bytes]:
    db.execute("DELETE FROM webauthn_challenges WHERE expires_at < datetime('now')")
    cid, challenge = secrets.token_urlsafe(24), secrets.token_bytes(32)
    db.execute("INSERT INTO webauthn_challenges (id, purpose, user_id, challenge, expires_at) VALUES (?, ?, ?, ?, datetime('now', '+5 minutes'))",
               (cid, purpose, user_id, challenge))
    return cid, challenge


def _take_challenge(cid: str, purpose: str, user_id: int | None) -> bytes | None:
    """Bir martalik: tekshiruv natijasidan qat'i nazar o'chiriladi."""
    with get_db(immediate=True) as db:
        row = one(db.execute("SELECT user_id, challenge FROM webauthn_challenges WHERE id = ? AND purpose = ? AND expires_at >= datetime('now')", (cid, purpose)))
        if not row or row["user_id"] != user_id:
            return None
        db.execute("DELETE FROM webauthn_challenges WHERE id = ?", (cid,))
    return row["challenge"]


def _handle(user_id: int) -> bytes:
    return f"sj-{user_id}".encode()


def _public(row: dict) -> dict:
    return {"id": row["id"], "name": row["name"], "backed_up": bool(row["backed_up"]), "created_at": row["created_at"], "last_used_at": row["last_used_at"]}


# ---------------- Kabinet: qo'shish va o'chirish ----------------
@require()
async def list_passkeys(request: Request):
    with get_db() as db:
        items = rows(db.execute("SELECT * FROM passkeys WHERE user_id = ? ORDER BY id", (request.state.user["id"],)))
    return ok({"items": [_public(r) for r in items]})


@require()
async def registration_options(request: Request):
    user = request.state.user
    data = await parse_body(request, PasskeyOptionsIn)
    rp_id, _ = relying_party(request)
    await check_password(user["id"], data.password)      # o'g'irlangan sessiya bilan doimiy kalit qo'shib bo'lmaydi
    with get_db(immediate=True) as db:
        existing = [r["credential_id"] for r in db.execute("SELECT credential_id FROM passkeys WHERE user_id = ?", (user["id"],)).fetchall()]
        if len(existing) >= MAX_PASSKEYS:
            raise HTTPException(409, tr("Ko'pi bilan {n} ta passkey saqlash mumkin", n=MAX_PASSKEYS))
        cid, challenge = _new_challenge(db, "register", user["id"])
    options = webauthn.generate_registration_options(
        rp_id=rp_id, rp_name="SARANJOM", user_id=_handle(user["id"]), user_name=user["email"], user_display_name=user["full_name"],
        challenge=challenge,
        authenticator_selection=AuthenticatorSelectionCriteria(resident_key=ResidentKeyRequirement.REQUIRED,
                                                               user_verification=UserVerificationRequirement.REQUIRED),
        exclude_credentials=[PublicKeyCredentialDescriptor(id=base64url_to_bytes(c)) for c in existing])
    return ok({"challenge_id": cid, "options": json.loads(webauthn.options_to_json(options))})


@require()
async def add_passkey(request: Request):
    user = request.state.user
    data = await parse_body(request, PasskeyIn)
    rp_id, origin = relying_party(request)
    failed = HTTPException(400, tr("Passkey tasdiqlanmadi. Qaytadan urinib ko'ring"))
    challenge = _take_challenge(data.challenge_id, "register", user["id"])
    if not challenge:
        raise failed
    try:
        result = webauthn.verify_registration_response(credential=data.credential, expected_challenge=challenge, expected_rp_id=rp_id,
                                                       expected_origin=origin, require_user_verification=True)
    except Exception as e:  # noqa: BLE001 — kutubxona buzuq ma'lumotga turli xatolar beradi
        log.info("Passkey ro'yxatdan o'tmadi: %s", type(e).__name__)
        raise failed
    response = data.credential.get("response")
    transports = response.get("transports") if isinstance(response, dict) else None
    transports = [t for t in transports if isinstance(t, str)][:6] if isinstance(transports, list) else []
    try:
        with get_db(immediate=True) as db:
            if db.execute("SELECT COUNT(*) FROM passkeys WHERE user_id = ?", (user["id"],)).fetchone()[0] >= MAX_PASSKEYS:
                raise HTTPException(409, tr("Ko'pi bilan {n} ta passkey saqlash mumkin", n=MAX_PASSKEYS))
            cur = db.execute("INSERT INTO passkeys (user_id, credential_id, public_key, sign_count, name, transports, backed_up) VALUES (?, ?, ?, ?, ?, ?, ?)",
                             (user["id"], bytes_to_base64url(result.credential_id), result.credential_public_key, result.sign_count, data.name,
                              json.dumps(transports), int(result.credential_backed_up)))
            audit(db, request, "passkey_added", "user", user["id"])
            item = one(db.execute("SELECT * FROM passkeys WHERE id = ?", (cur.lastrowid,)))
    except sqlite3.IntegrityError:
        raise HTTPException(409, tr("Bu qurilma allaqachon qo'shilgan"))
    return ok({"item": _public(item)}, 201)


@require()
async def remove_passkey(request: Request):
    user = request.state.user
    with get_db(immediate=True) as db:
        if db.execute("DELETE FROM passkeys WHERE id = ? AND user_id = ?", (path_int(request), user["id"])).rowcount != 1:
            raise HTTPException(404, tr("Topilmadi"))
        audit(db, request, "passkey_removed", "user", user["id"])
    return ok()


# ---------------- Kirish ----------------
async def login_options(request: Request):
    if not passkey_limiter.hit(client_ip(request)):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    rp_id, _ = relying_party(request)
    with get_db(immediate=True) as db:
        cid, challenge = _new_challenge(db, "login", None)
    # allow_credentials bo'sh: qurilma o'zi shu saytga tegishli kalitlarni taklif qiladi, email so'ralmaydi
    options = webauthn.generate_authentication_options(rp_id=rp_id, challenge=challenge, user_verification=UserVerificationRequirement.REQUIRED)
    return ok({"challenge_id": cid, "options": json.loads(webauthn.options_to_json(options))})


async def login_verify(request: Request):
    if not passkey_limiter.hit(client_ip(request)):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    data = await parse_body(request, PasskeyLoginIn)
    rp_id, origin = relying_party(request)
    failed = HTTPException(401, tr("Passkey bilan kirib bo'lmadi"))
    challenge = _take_challenge(data.challenge_id, "login", None)
    credential_id = data.credential.get("id")
    if not challenge or not isinstance(credential_id, str):
        raise failed
    with get_db() as db:
        row = one(db.execute("SELECT * FROM passkeys WHERE credential_id = ?", (credential_id,)))
    if not row:
        raise failed
    try:
        result = await run_in_threadpool(webauthn.verify_authentication_response, credential=data.credential, expected_challenge=challenge,
                                         expected_rp_id=rp_id, expected_origin=origin, credential_public_key=row["public_key"],
                                         credential_current_sign_count=row["sign_count"], require_user_verification=True)
        handle = data.credential["response"].get("userHandle")
        if handle and base64url_to_bytes(handle) != _handle(row["user_id"]):
            raise failed
    except Exception as e:  # noqa: BLE001
        log.info("Passkey bilan kirish rad etildi: %s", type(e).__name__)
        raise failed
    with get_db(immediate=True) as db:
        user = one(db.execute(f"SELECT {FIELDS} FROM users WHERE id = ? AND deleted_at IS NULL", (row["user_id"],)))
        if not user:
            raise failed
        if not user["is_active"]:
            raise HTTPException(403, tr("Akkaunt bloklangan. Administrator bilan bog'laning"))
        db.execute("UPDATE passkeys SET sign_count = ?, last_used_at = datetime('now') WHERE id = ?", (result.new_sign_count, row["id"]))
        return _login_response(db, user, request, remember=data.remember)


routes = [
    Route("/api/account/passkeys/options", registration_options, methods=["POST"]),
    Route("/api/account/passkeys", list_passkeys, methods=["GET"]),
    Route("/api/account/passkeys", add_passkey, methods=["POST"]),
    Route("/api/account/passkeys/{id}", remove_passkey, methods=["DELETE"]),
    Route("/api/auth/passkey/options", login_options, methods=["POST"]),
    Route("/api/auth/passkey/verify", login_verify, methods=["POST"]),
]
