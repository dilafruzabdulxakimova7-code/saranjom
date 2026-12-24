"""Xavfsizlik: parol xeshlash (scrypt), JWT sessiyalar, rol bo'yicha kirish, so'rovlarni cheklash."""
import base64
import functools
import hashlib
import hmac
import ipaddress
import re
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from threading import Lock

import jwt
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException
from starlette.requests import Request

from . import sandbox
from .config import settings
from .db import get_db, one
from .i18n import tr

# ---------------- Parollar (scrypt) ----------------
_N, _R, _P, _DKLEN = 2**14, 8, 1, 64


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=_DKLEN)
    return "scrypt${}${}${}${}${}".format(_N, _R, _P, base64.b64encode(salt).decode(), base64.b64encode(dk).decode())


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, n, r, p, salt_b64, dk_b64 = stored.split("$")
        if algo != "scrypt":
            return False
        salt, expected = base64.b64decode(salt_b64), base64.b64decode(dk_b64)
        dk = hashlib.scrypt(password.encode(), salt=salt, n=int(n), r=int(r), p=int(p), dklen=len(expected))
        return hmac.compare_digest(dk, expected)
    except Exception:
        return False


_DUMMY_HASH = hash_password(secrets.token_hex(8))


def burn_time() -> None:
    """Mavjud bo'lmagan akkaunt uchun ham xesh hisoblaymiz: javob vaqtidan akkaunt borligini bilib bo'lmaydi."""
    verify_password("x", _DUMMY_HASH)


# Eng ko'p sinab ko'riladigan parollar: so'z + raqam ko'rinishidagilar va tayyor ketma-ketliklar
COMMON_WORDS = {"password", "qwerty", "qwertyuiop", "admin", "welcome", "iloveyou", "letmein", "parol", "salom", "saranjom",
                "toshkent", "tashkent", "uzbekistan", "football", "monkey", "dragon"}
COMMON_PASSWORDS = {"aa123456", "abc12345", "abcd1234", "qwer1234", "1q2w3e4r", "a1234567", "12345678a", "aa12345678"}
LEET = str.maketrans({"@": "a", "0": "o", "$": "s", "1": "i", "3": "e"})


def _is_common(password: str) -> bool:
    lower = password.lower()
    stem = re.fullmatch(r"(.*?)\d*[!.]*", lower, re.S).group(1)
    return re.sub(r"[^a-z0-9]", "", lower) in COMMON_PASSWORDS or re.sub(r"[^a-z]", "", stem.translate(LEET)) in COMMON_WORDS


def password_problem(password: str, email: str = "") -> str | None:
    """Parol qoidalari: kamida 8 belgi, katta va kichik harf, raqam; mashhur parol va email nomi taqiqlanadi. None — yaroqli."""
    if len(password) < 8:
        return tr("Parol kamida 8 ta belgidan iborat bo'lishi kerak")
    if not (re.search(r"[a-zа-я]", password) and re.search(r"[A-ZА-Я]", password) and re.search(r"\d", password)):
        return tr("Parolda katta harf, kichik harf va raqam bo'lishi kerak")
    if _is_common(password):
        return tr("Bu parol juda oson topiladi. Boshqasini tanlang")
    name = email.split("@")[0].lower()
    if len(name) >= 4 and name in password.lower():
        return tr("Parolda email manzilingizdagi nom bo'lmasligi kerak")
    return None


# ---------------- Sessiyalar (JWT + bazadagi yozuv) ----------------
SESSION_TOUCH_SEC = 300


def _jti_hash(jti: str) -> str:
    return hashlib.sha256(jti.encode()).hexdigest()


def create_session(db, user_id: int, role: str, request: Request | None = None, hours: int | None = None) -> str:
    jti = secrets.token_urlsafe(24)
    ua = (request.headers.get("user-agent", "") if request else "")[:200]
    now = datetime.now(timezone.utc)
    expires = now + timedelta(hours=hours or settings.TOKEN_TTL_HOURS)
    db.execute("INSERT INTO sessions (id, user_id, ip, user_agent, expires_at) VALUES (?, ?, ?, ?, ?)",
               (_jti_hash(jti), user_id, client_ip(request) if request else None, ua, expires.strftime("%Y-%m-%d %H:%M:%S")))
    payload = {"sub": str(user_id), "role": role, "jti": jti, "iat": now, "exp": expires}
    if sandbox.active():
        payload["dm"] = 1            # demo bazadagi sessiya: middleware shu belgi bo'yicha so'rovni demo bazaga yo'naltiradi
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except jwt.PyJWTError:
        return None


def revoke_user_sessions(db, user_id: int, except_sid: str | None = None) -> int:
    sql, params = "UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL", [user_id]
    if except_sid:
        sql += " AND id != ?"
        params.append(except_sid)
    return db.execute(sql, params).rowcount


def set_auth_cookie(response, token: str, persistent: bool = True) -> None:
    # persistent=False — brauzer yopilganda o'chadigan cookie
    response.set_cookie(settings.COOKIE_NAME, token, max_age=settings.TOKEN_TTL_HOURS * 3600 if persistent else None, httponly=True,
                        secure=settings.COOKIE_SECURE, samesite="lax", path="/")


def clear_auth_cookie(response) -> None:
    response.delete_cookie(settings.COOKIE_NAME, path="/")


USER_FIELDS = "id, full_name, email, phone, role, lang, is_active, email_verified, is_demo, created_at"


def _token(request: Request) -> str | None:
    token = request.cookies.get(settings.COOKIE_NAME)
    if not token:
        auth = request.headers.get("authorization", "")
        if auth.lower().startswith("bearer "):
            token = auth[7:]
    return token


def current_user_or_none(request: Request) -> dict | None:
    token = _token(request)
    payload = decode_token(token) if token else None
    if not payload or "jti" not in payload:
        return None
    sid = _jti_hash(payload["jti"])
    # Har so'rovda bazadan tekshiriladi: bekor qilingan sessiya yoki bloklangan foydalanuvchi darhol chiqariladi.
    # Rol ham bazadan olinadi (tokendagi rolga ishonilmaydi).
    with get_db() as db:
        sess = one(db.execute("SELECT user_id, revoked_at, last_seen FROM sessions WHERE id = ?", (sid,)))
        if not sess or sess["revoked_at"] or sess["user_id"] != int(payload["sub"]):
            return None
        user = one(db.execute(f"SELECT {USER_FIELDS} FROM users WHERE id = ? AND deleted_at IS NULL", (sess["user_id"],)))
        if not user or not user["is_active"]:
            return None
        if (datetime.now(timezone.utc).replace(tzinfo=None) - datetime.fromisoformat(sess["last_seen"])).total_seconds() > SESSION_TOUCH_SEC:
            db.execute("UPDATE sessions SET last_seen = datetime('now') WHERE id = ?", (sid,))
    user["session_id"] = sid
    return user


def normalize_phone(raw: str | None) -> str | None:
    """+998 90 123-45-67, 998901234567, 901234567 -> +998901234567. Noto'g'ri bo'lsa None."""
    if not raw:
        return None
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 9:
        digits = "998" + digits
    if len(digits) != 12 or not digits.startswith("998"):
        return None
    return "+" + digits


def new_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_code(code: str, purpose: str, target: str) -> str:
    msg = f"{purpose}|{target.lower()}|{code}".encode()
    return hmac.new(settings.SECRET_KEY.encode(), msg, hashlib.sha256).hexdigest()


def require(*roles: str):
    """Dekorator: kirganlikni va (berilgan bo'lsa) rolni tekshiradi."""
    def decorator(fn):
        @functools.wraps(fn)
        async def wrapper(request: Request):
            user = current_user_or_none(request)
            if not user:
                raise HTTPException(401, tr("Avval tizimga kiring"))
            if roles and user["role"] not in roles:
                raise HTTPException(403, tr("Bu amal uchun huquqingiz yo'q"))
            request.state.user = user
            return await fn(request)
        return wrapper
    return decorator


def client_ip(request: Request | None) -> str:
    """Mijoz IP'si (chegaralar shunga bog'lanadi). X-Forwarded-For'ga ko'r-ko'rona ishonilmaydi: mijoz uni o'zi yozib,
    har so'rovda "yangi IP" bo'la olardi. Proksi ortida TRUSTED_PROXY_HOPS=N bersangiz, sarlavhaning o'ngdan N-yozuvi olinadi
    (uni faqat bizning proksimiz qo'shadi). Sarlavha kutilgandan qisqa yoki noto'g'ri bo'lsa — to'g'ridan-to'g'ri ulanish manzili."""
    if not request:
        return "?"
    peer = request.client.host if request.client else "?"
    hops = settings.TRUSTED_PROXY_HOPS
    if hops > 0:
        # Chekka (Cloudflare) har so'rovda mijoz IP'sini o'zi yozadigan sarlavha: X-Forwarded-For oxirida mijoz emas, chekka
        # serveri turishi mumkin (hamma foydalanuvchi bitta IP bo'lib qolib, kirish chegarasi hammani bloklaydi).
        if settings.CLIENT_IP_HEADER:
            try:
                return str(ipaddress.ip_address((request.headers.get(settings.CLIENT_IP_HEADER) or "").strip()))
            except ValueError:
                pass
        parts = [x.strip() for x in (request.headers.get("x-forwarded-for") or "").split(",") if x.strip()]
        if len(parts) >= hops:
            try:
                return str(ipaddress.ip_address(parts[-hops]))
            except ValueError:
                pass
    return peer


class RateLimiter:
    def __init__(self, limit: int, window: int):
        self.limit, self.window = limit, window
        self._hits: dict[str, deque] = defaultdict(deque)
        self._lock = Lock()

    def hit(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            q = self._hits[key]
            while q and now - q[0] > self.window:
                q.popleft()
            if len(q) >= self.limit:
                return False
            q.append(now)
            return True

    def blocked(self, key: str) -> bool:
        """Chegaraga yetganmi? Urinishni hisoblamaydi (faqat muvaffaqiyatsizlarni `hit` bilan yozish uchun)."""
        now = time.monotonic()
        with self._lock:
            q = self._hits.get(key)
            if not q:
                return False
            while q and now - q[0] > self.window:
                q.popleft()
            return len(q) >= self.limit

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)


login_limiter = RateLimiter(settings.LOGIN_ATTEMPTS, settings.LOGIN_WINDOW_SEC)
account_limiter = RateLimiter(20, 900)
passkey_limiter = RateLimiter(40, 900)
password_check_limiter = RateLimiter(20, 900)
code_limiter = RateLimiter(10, 900)
forgot_limiter = RateLimiter(5, 900)
upload_limiter = RateLimiter(30, 3600)
resend_limiter = RateLimiter(1, settings.CODE_RESEND_SEC)   # bitta email uchun kod oralig'i
register_limiter = RateLimiter(settings.REGISTER_PER_HOUR, 3600)
message_limiter = RateLimiter(30, 60)
booking_limiter = RateLimiter(20, 3600)
contact_limiter = RateLimiter(5, 3600)
location_limiter = RateLimiter(30, 60)          # joylashuv yangilanishi: tozalovchiga daqiqada 30 ta
test_email_limiter = RateLimiter(5, 3600)


async def check_password(user_id: int, password: str) -> None:
    """Kirgan foydalanuvchidan joriy parolni qayta so'rash. Taxmin qilishga qarshi chegaralangan."""
    key = f"u{user_id}"
    if not password_check_limiter.hit(key):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    with get_db() as db:
        row = db.execute("SELECT password_hash FROM users WHERE id = ?", (user_id,)).fetchone()
    if not row or not await run_in_threadpool(verify_password, password, row["password_hash"]):
        raise HTTPException(403, tr("Joriy parol noto'g'ri"))
    password_check_limiter.reset(key)
