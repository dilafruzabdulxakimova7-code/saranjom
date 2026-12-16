"""Ilovaning kirish nuqtasi: marshrutlar, middleware'lar, xatolarni qayta ishlash, statik fayllar."""
import logging
import mimetypes
import os
from contextlib import asynccontextmanager

from starlette.applications import Starlette
from starlette.exceptions import HTTPException
from starlette.middleware import Middleware
from starlette.middleware.gzip import GZipMiddleware
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles
from starlette.types import ASGIApp, Receive, Scope, Send

from .config import settings
from .db import get_db, init_db
from .i18n import current_lang, detect_lang, tr
from .routes import account, admin, auth, bookings, public
from .utils import ApiValidationError

log = logging.getLogger("saranjom")
mimetypes.add_type("application/manifest+json", ".webmanifest")
APP_VERSION = "1.0 (2026-12-16)"

SECURITY_HEADERS = {
    b"x-content-type-options": b"nosniff",
    b"x-frame-options": b"DENY",
    b"referrer-policy": b"strict-origin-when-cross-origin",
    b"permissions-policy": b"camera=(), microphone=(), geolocation=()",
    b"content-security-policy": (b"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; "
                                 b"connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; "
                                 b"manifest-src 'self'; worker-src 'self'"),
    b"cross-origin-opener-policy": b"same-origin",
    b"cross-origin-resource-policy": b"same-origin",
}
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class BodyTooLarge(Exception):
    pass


class SecurityMiddleware:
    """1) Har javobga xavfsizlik sarlavhalari. 2) CSRF: API'ga o'zgartiruvchi so'rovlar faqat 'X-Requested-With: fetch' bilan
    (begona sayt brauzer orqali bunday sarlavha qo'sha olmaydi). 3) So'rov hajmi chegarasi."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope.get("headers") or [])
        current_lang.set(detect_lang(headers.get(b"cookie", b"").decode("latin-1"), headers.get(b"accept-language", b"").decode("latin-1")))
        path = scope["path"]
        if scope["method"] in UNSAFE_METHODS and path.startswith("/api/"):
            if headers.get(b"x-requested-with") != b"fetch":
                return await JSONResponse({"detail": tr("CSRF tekshiruvidan o'tmadi")}, status_code=403)(scope, receive, send)
            limit = settings.MAX_JSON_BODY
            try:
                declared = int(headers.get(b"content-length", b"0") or 0)
            except ValueError:
                declared = 0
            if declared > limit:
                return await JSONResponse({"detail": tr("So'rov hajmi juda katta")}, status_code=413)(scope, receive, send)
            received = {"n": 0}
            inner_receive = receive

            async def receive():  # noqa: F811 — Content-Length ko'rsatilmagan oqimli so'rovlar uchun ham sanaymiz
                message = await inner_receive()
                if message["type"] == "http.request":
                    received["n"] += len(message.get("body", b""))
                    if received["n"] > limit:
                        raise BodyTooLarge()
                return message

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                hdrs = list(message.get("headers", []))
                existing = {k.lower() for k, _ in hdrs}
                hdrs += [(k, v) for k, v in SECURITY_HEADERS.items() if k not in existing]
                if path.startswith("/api/"):
                    hdrs.append((b"cache-control", b"no-store"))
                elif b"cache-control" not in existing:
                    hdrs.append((b"cache-control", b"no-cache"))   # ETag bilan tekshiriladi: yangi versiya darhol ko'rinadi
                if settings.COOKIE_SECURE:
                    hdrs.append((b"strict-transport-security", b"max-age=31536000; includeSubDomains"))
                message["headers"] = hdrs
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        except BodyTooLarge:
            await JSONResponse({"detail": tr("So'rov hajmi juda katta")}, status_code=413)(scope, receive, send)


async def http_error(request: Request, exc: HTTPException):
    if not request.url.path.startswith("/api/") and exc.status_code == 404:
        return FileResponse(settings.STATIC_DIR / "index.html", status_code=200)   # SPA: noma'lum yo'l bosh sahifaga
    return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)


async def validation_error(request: Request, exc: ApiValidationError):
    first = exc.errors[0] if exc.errors else {"msg": tr("Ma'lumotlar noto'g'ri")}
    return JSONResponse({"detail": first["msg"], "errors": exc.errors}, status_code=422)


async def server_error(request: Request, exc: Exception):
    log.exception("Kutilmagan xato: %s %s", request.method, request.url.path)
    return JSONResponse({"detail": tr("Serverda kutilmagan xato yuz berdi")}, status_code=500)


async def health(request: Request):
    from . import persist
    st = persist.status()
    return JSONResponse({"status": "ok", "version": APP_VERSION, "storage": "supabase" if st["enabled"] else "local",
                         "storage_ok": st["last_error"] is None if st["enabled"] else None})


async def api_not_found(request: Request):
    raise HTTPException(404, tr("API manzili topilmadi"))


def ensure_admins() -> None:
    """ADMIN_EMAILS dagi (birinchi) akkaunt admin bo'ladi. Admin ro'yxatdan o'tish orqali hech qachon berilmaydi.
    ADMIN_PASSWORD berilsa: akkaunt yo'q bo'lsa yaratiladi; bor bo'lib admin bo'lmasa — admin qilinadi va paroli o'rnatiladi
    (oldindan boshqa odam shu emailni band qilgan bo'lsa ham egallab olinadi); ADMIN_PASSWORD_RESET=true — parol har safar qayta o'rnatiladi."""
    from .security import hash_password, revoke_user_sessions
    pw = os.getenv("ADMIN_PASSWORD", "").strip()
    if not settings.ADMIN_EMAILS or not pw:
        return
    reset = os.getenv("ADMIN_PASSWORD_RESET", "").lower() == "true"
    with get_db(immediate=True) as db:
        for email in list(settings.ADMIN_EMAILS)[:1]:
            u = db.execute("SELECT id, role FROM users WHERE email = ?", (email,)).fetchone()
            if not u:
                db.execute("INSERT INTO users (full_name, email, password_hash, role, email_verified) VALUES (?, ?, ?, 'admin', 1)", ("Administrator", email, hash_password(pw)))
                log.info("Administrator yaratildi: %s", email)
            elif u["role"] != "admin" or reset:
                db.execute("UPDATE users SET role = 'admin', password_hash = ?, is_active = 1, deleted_at = NULL, email_verified = 1 WHERE id = ?", (hash_password(pw), u["id"]))
                revoke_user_sessions(db, u["id"])
                log.info("Administrator tayyorlandi: %s", email)


def seed_if_requested() -> None:
    if os.getenv("SEED_DEMO", "").strip().lower() not in ("1", "true", "yes", "on"):
        return
    from scripts import seed
    seed.seed()


@asynccontextmanager
async def lifespan(app):
    from . import housekeeping, persist, usersync
    persist.restore()        # Supabase sozlangan bo'lsa: oxirgi nusxani tiklash
    init_db()
    seed_if_requested()
    ensure_admins()
    housekeeping.expire_stale()
    log.info("Ma'lumotlar bazasi tayyor: %s", settings.DB_PATH)
    persist.start()
    usersync.start()
    housekeeping.start()
    yield
    housekeeping.stop()
    usersync.stop()
    persist.stop()


def create_app() -> Starlette:
    routes = [
        Route("/api/health", health),
        *auth.routes, *public.routes, *bookings.routes, *account.routes, *admin.routes,
        Route("/api/{rest:path}", api_not_found, methods=["GET", "POST", "PUT", "PATCH", "DELETE"]),
        Mount("/", StaticFiles(directory=settings.STATIC_DIR, html=True), name="static"),
    ]
    return Starlette(
        debug=False, routes=routes,
        middleware=[Middleware(SecurityMiddleware), Middleware(GZipMiddleware, minimum_size=800)],
        exception_handlers={HTTPException: http_error, ApiValidationError: validation_error, Exception: server_error},
        lifespan=lifespan,
    )


logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
app = create_app()
