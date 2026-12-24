"""Ilovaning kirish nuqtasi: marshrutlar, middleware'lar, xatolarni qayta ishlash, statik fayllar."""
import logging
import mimetypes
import os
import re
from contextlib import asynccontextmanager

from starlette.applications import Starlette
from starlette.exceptions import HTTPException
from starlette.middleware import Middleware
from starlette.middleware.gzip import GZipMiddleware
from starlette.requests import Request
from starlette.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse, RedirectResponse, Response
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles
from starlette.types import ASGIApp, Receive, Scope, Send

from . import sandbox
from .config import PUBLISHED_DEMO_PASSWORD, settings
from .db import get_db, init_db
from .i18n import SUPPORTED, current_lang, detect_lang, tr
from .security import _token, decode_token
from .routes import account, admin, auth, billing, bookings, contracts, documents, passkeys, progress, public, tracking
from .utils import ApiValidationError

log = logging.getLogger("saranjom")
mimetypes.add_type("application/manifest+json", ".webmanifest")
for _type, _ext in (("image/webp", ".webp"), ("image/avif", ".avif"), ("image/svg+xml", ".svg"), ("text/javascript", ".js")):
    mimetypes.add_type(_type, _ext)       # minimal Docker tasvirida /etc/mime.types bo'lmasligi mumkin
APP_VERSION = "1.0 (2026-12-16)"

SECURITY_HEADERS = {
    b"x-content-type-options": b"nosniff",
    b"x-frame-options": b"DENY",
    b"referrer-policy": b"strict-origin-when-cross-origin",
    b"permissions-policy": b"camera=(), microphone=(), geolocation=(self)",     # joylashuv: faqat o'z saytimiz (tozalovchi yo'l ko'rsatishi, manzil belgilash)
    b"content-security-policy": (b"default-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; script-src 'self'; "
                                 b"connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; "
                                 b"manifest-src 'self'; worker-src 'self'"),
    b"cross-origin-opener-policy": b"same-origin",
    b"cross-origin-resource-policy": b"same-origin",
}
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class BodyTooLarge(Exception):
    pass


def _is_demo_session(scope: Scope) -> bool:
    """Imzolangan tokendagi `dm` belgisi: sessiya demo bazada ochilgan (soxtalashtirib bo'lmaydi)."""
    token = _token(Request(scope))
    payload = decode_token(token) if token else None
    return bool(payload and payload.get("dm"))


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
        sandbox_token = None
        if settings.DEMO_SANDBOX and _is_demo_session(scope):
            sandbox_token = sandbox._active.set(True)         # shu so'rov davomida baza amallari demo bazada
            sandbox.touch()
        try:
            await self._handle(scope, receive, send, headers, path)
        finally:
            if sandbox_token is not None:
                sandbox._active.reset(sandbox_token)

    async def _handle(self, scope: Scope, receive: Receive, send: Send, headers: dict, path: str):
        if scope["method"] in UNSAFE_METHODS and path.startswith("/api/"):
            if headers.get(b"x-requested-with") != b"fetch":
                return await JSONResponse({"detail": tr("CSRF tekshiruvidan o'tmadi")}, status_code=403)(scope, receive, send)
            limit = settings.MAX_JSON_BODY
            if (scope["method"] == "PUT" and path.startswith("/api/cleaner/documents/")) or (scope["method"] == "POST" and path.endswith("/photos") and path.startswith("/api/bookings/")):
                limit = settings.MAX_IMAGE_MB * 1024 * 1024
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
                    # rasm va ikonkalar kamdan-kam o'zgaradi: kun bo'yi keshlanadi; kod har safar ETag bilan tekshiriladi (yangi versiya darhol ko'rinadi)
                    hdrs.append((b"cache-control", b"public, max-age=86400, stale-while-revalidate=604800" if path.startswith(("/img/", "/icons/")) else b"no-cache"))
                if settings.COOKIE_SECURE:
                    hdrs.append((b"strict-transport-security", b"max-age=31536000; includeSubDomains"))
                message["headers"] = hdrs
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        except BodyTooLarge:
            await JSONResponse({"detail": tr("So'rov hajmi juda katta")}, status_code=413)(scope, receive, send)


_HOST_OK = re.compile(r"^[A-Za-z0-9.\-]+(:\d{1,5})?$")


def origin(request: Request) -> str:
    """Saytning asl manzili (og:image, canonical, sitemap uchun). PUBLIC_URL berilgan bo'lsa — o'sha; aks holda so'rov manzili
    (faqat oddiy host nomi bo'lsa: sarlavhadan o'zboshimchalik matn sahifaga kirib qolmasin)."""
    base = settings.PUBLIC_URL.strip().rstrip("/")
    if base.startswith(("http://", "https://")):
        return base
    host = request.headers.get("host", "")
    return f"{request.url.scheme}://{host}" if _HOST_OK.match(host) else "http://localhost"


_index_cache: dict = {}


def index_page(request: Request, status_code: int = 200) -> Response:
    """index.html: og:image va canonical absolyut bo'lishi uchun `__ORIGIN__` haqiqiy manzilga almashtiriladi."""
    path = settings.STATIC_DIR / "index.html"
    mtime = path.stat().st_mtime
    if _index_cache.get("mtime") != mtime:
        _index_cache.update(mtime=mtime, text=path.read_text(encoding="utf-8"))
    return HTMLResponse(_index_cache["text"].replace("__ORIGIN__", origin(request)), status_code=status_code, headers={"Cache-Control": "no-cache"})


async def home(request: Request):
    return index_page(request)


async def robots(request: Request):
    return PlainTextResponse(f"User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: {origin(request)}/sitemap.xml\n")


async def sitemap(request: Request):
    # Ilova bitta sahifali (hash marshrutlar), shuning uchun qidiruvga faqat bosh sahifa beriladi.
    xml = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{origin(request)}/</loc></url></urlset>\n'
    return Response(xml, media_type="application/xml")


async def http_error(request: Request, exc: HTTPException):
    if not request.url.path.startswith("/api/") and exc.status_code == 404:
        return index_page(request)                                           # SPA: noma'lum yo'l bosh sahifaga
    return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)


async def validation_error(request: Request, exc: ApiValidationError):
    first = exc.errors[0] if exc.errors else {"msg": tr("Ma'lumotlar noto'g'ri")}
    return JSONResponse({"detail": first["msg"], "errors": exc.errors}, status_code=422)


async def server_error(request: Request, exc: Exception):
    log.exception("Kutilmagan xato: %s %s", request.method, request.url.path)
    return JSONResponse({"detail": tr("Serverda kutilmagan xato yuz berdi")}, status_code=500)


async def language_address(request):
    """/uz, /ru/login kabi manzillar: tilni eslab qolib, ilovaning o'sha bo'limiga o'tkazadi (faqat shu sayt ichida)."""
    _, code, *rest = request.url.path.split("/", 2)
    response = RedirectResponse(f"/#/{rest[0].lstrip('/') if rest else ''}", status_code=302)
    response.set_cookie("lang", code, max_age=365 * 86400, samesite="lax", path="/")
    return response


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
    from .security import hash_password, revoke_user_sessions, verify_password
    pw = os.getenv("ADMIN_PASSWORD", "").strip()
    if not settings.ADMIN_EMAILS or not pw:
        return
    production = settings.ENV == "production"
    if production and pw == PUBLISHED_DEMO_PASSWORD:
        log.warning("ADMIN_PASSWORD hammaga ma'lum demo parol — e'tiborga olinmadi")
        return
    reset = os.getenv("ADMIN_PASSWORD_RESET", "").lower() == "true"
    with get_db(immediate=True) as db:
        for email in list(settings.ADMIN_EMAILS)[:1]:
            u = db.execute("SELECT id, role, password_hash FROM users WHERE email = ?", (email,)).fetchone()
            if not u:
                db.execute("INSERT INTO users (full_name, email, password_hash, role, email_verified) VALUES (?, ?, ?, 'admin', 1)", ("Administrator", email, hash_password(pw)))
                log.info("Administrator yaratildi: %s", email)
            elif u["role"] != "admin" or reset or (production and verify_password(PUBLISHED_DEMO_PASSWORD, u["password_hash"])):
                db.execute("UPDATE users SET role = 'admin', password_hash = ?, is_active = 1, block_reason = NULL, deleted_at = NULL, email_verified = 1 WHERE id = ?", (hash_password(pw), u["id"]))
                revoke_user_sessions(db, u["id"])
                log.info("Administrator tayyorlandi: %s", email)


def lock_published_demo_accounts() -> None:
    """Productionda paroli hammaga ma'lum demo hisoblar bilan kirib bo'lmaydi: hisob o'chirilmaydi, bloklanadi va
    sessiyalari yopiladi. Parolini o'zgartirgan demo hisoblarga tegilmaydi."""
    if settings.ENV != "production":
        return
    from .security import revoke_user_sessions, verify_password
    with get_db(immediate=True) as db:
        for u in db.execute("SELECT id, email, password_hash FROM users WHERE is_demo = 1 AND is_active = 1 AND deleted_at IS NULL").fetchall():
            if verify_password(PUBLISHED_DEMO_PASSWORD, u["password_hash"]):
                db.execute("UPDATE users SET is_active = 0, block_reason = 'Ochiq demo paroli' WHERE id = ?", (u["id"],))
                revoke_user_sessions(db, u["id"])
                log.warning("Ochiq parolli demo hisob bloklandi: %s", u["email"])


def apply_private_demo_password() -> None:
    """Productionda demo hisoblar internetda ham ishlashi uchun: Render'da DEMO_PASSWORD berilgan bo'lsa, barcha demo hisoblarning
    paroli shunga almashtiriladi va "Ochiq demo paroli" sababli bloklanganlari ochiladi. Parol repoda emas, faqat Render muhitida.
    Yaroqsiz parol (qisqa, kuchsiz yoki ochiq demo paroli) e'tiborga olinmaydi: hisoblar bloklanishda qoladi."""
    password = os.getenv("DEMO_PASSWORD", "")
    if settings.ENV != "production" or not password:
        return
    from .security import hash_password, password_problem, revoke_user_sessions, verify_password
    if password == PUBLISHED_DEMO_PASSWORD or len(password) < 12 or password_problem(password):
        log.warning("DEMO_PASSWORD e'tiborga olinmadi: kamida 12 belgi, katta-kichik harf va raqam bo'lishi, ochiq demo paroli bo'lmasligi kerak")
        return
    with get_db(immediate=True) as db:
        for u in db.execute("SELECT id, email, password_hash, is_active, block_reason FROM users WHERE is_demo = 1 AND deleted_at IS NULL").fetchall():
            if not verify_password(password, u["password_hash"]):
                db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(password), u["id"]))
                revoke_user_sessions(db, u["id"])
            if not u["is_active"] and u["block_reason"] == "Ochiq demo paroli":
                db.execute("UPDATE users SET is_active = 1, block_reason = NULL WHERE id = ?", (u["id"],))
                log.info("Demo hisob ochildi (shaxsiy DEMO_PASSWORD): %s", u["email"])


def seed_if_requested() -> None:
    if os.getenv("SEED_DEMO", "").strip().lower() not in ("1", "true", "yes", "on"):
        return
    if settings.ENV == "production":
        from .security import password_problem
        private = os.getenv("SEED_PASSWORD", "")
        if not private or private == PUBLISHED_DEMO_PASSWORD or password_problem(private):
            log.warning("SEED_DEMO e'tiborga olinmadi: productionda demo ma'lumot uchun shaxsiy, kuchli SEED_PASSWORD kerak")
            return
    from scripts import seed
    seed.seed()


@asynccontextmanager
async def lifespan(app):
    from . import housekeeping, persist, usersync
    persist.restore()        # Supabase sozlangan bo'lsa: oxirgi nusxani tiklash
    init_db()
    seed_if_requested()
    if settings.DEMO_SANDBOX:
        sandbox.rebuild()          # demo bazani har ishga tushganda toza nusxadan boshlaymiz
    apply_private_demo_password()
    lock_published_demo_accounts()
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
        Route("/", home), Route("/index.html", home), Route("/robots.txt", robots), Route("/sitemap.xml", sitemap),
        *auth.routes, *public.routes, *bookings.routes, *documents.routes, *passkeys.routes, *progress.routes, *tracking.routes, *billing.routes, *contracts.routes, *account.routes, *admin.routes,
        Route("/api/{rest:path}", api_not_found, methods=["GET", "POST", "PUT", "PATCH", "DELETE"]),
        *(Route(path, language_address) for code in SUPPORTED for path in (f"/{code}", f"/{code}/{{rest:path}}")),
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
