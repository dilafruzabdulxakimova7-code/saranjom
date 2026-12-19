"""Umumiy yordamchilar: validatsiya, vaqt, bildirishnoma, audit, pul hisobi."""
import json
from datetime import datetime, timedelta, timezone

from pydantic import BaseModel, ValidationError
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse

from .i18n import tr

TASHKENT = timezone(timedelta(hours=5))   # UTC+5, yozgi vaqt yo'q
FMT = "%Y-%m-%d %H:%M"


class ApiValidationError(Exception):
    def __init__(self, errors: list[dict]):
        self.errors = errors


def _message(err: dict) -> str:
    t, ctx = err.get("type", ""), err.get("ctx") or {}
    if t == "value_error":
        return tr(str(ctx.get("error", err.get("msg"))).removeprefix("Value error, "))
    if t == "missing":
        return tr("Majburiy maydon")
    if t == "string_too_short":
        return tr("Kamida {n} ta belgi bo'lishi kerak", n=ctx.get("min_length"))
    if t == "string_too_long":
        return tr("Ko'pi bilan {n} ta belgi bo'lishi mumkin", n=ctx.get("max_length"))
    if t in ("greater_than_equal", "greater_than"):
        return tr("Qiymat {n} dan kichik bo'lmasligi kerak", n=ctx.get("ge", ctx.get("gt")))
    if t in ("less_than_equal", "less_than"):
        return tr("Qiymat {n} dan katta bo'lmasligi kerak", n=ctx.get("le", ctx.get("lt")))
    if t == "literal_error":
        return tr("Ruxsat etilgan qiymatlardan birini tanlang")
    if t.startswith("int") or t.startswith("float"):
        return tr("Son kiritilishi kerak")
    if t == "extra_forbidden":
        return tr("Ortiqcha maydon")
    return tr("Qiymat noto'g'ri")


async def parse_body(request: Request, model: type[BaseModel]):
    try:
        data = await request.json()
    except Exception:
        raise HTTPException(400, tr("So'rov tanasi JSON formatida bo'lishi kerak"))
    if not isinstance(data, dict):
        raise HTTPException(400, tr("So'rov tanasi obyekt bo'lishi kerak"))
    try:
        return model.model_validate(data)
    except ValidationError as exc:
        raise ApiValidationError([{"field": str(e["loc"][0]) if e.get("loc") else "", "msg": _message(e)} for e in exc.errors()])


def path_int(request: Request, name: str = "id") -> int:
    try:
        return int(request.path_params[name])
    except (KeyError, ValueError):
        raise HTTPException(404, tr("Topilmadi"))


def q_int(request: Request, name: str, default=None, lo=None, hi=None):
    raw = request.query_params.get(name)
    if raw in (None, ""):
        return default
    try:
        val = int(raw)
    except ValueError:
        raise HTTPException(400, tr("'{name}' parametri son bo'lishi kerak", name=name))
    if lo is not None:
        val = max(lo, val)
    if hi is not None:
        val = min(hi, val)
    return val


def q_str(request: Request, name: str, max_len: int = 60):
    raw = (request.query_params.get(name) or "").strip()
    return raw[:max_len] or None


def ok(data=None, status: int = 200) -> JSONResponse:
    return JSONResponse(data if data is not None else {"ok": True}, status_code=status)


def now_local() -> datetime:
    """Hozirgi Toshkent vaqti (tzsiz)."""
    return datetime.now(TASHKENT).replace(tzinfo=None, second=0, microsecond=0)


def parse_dt(value: str) -> datetime:
    return datetime.strptime(value, FMT)


def fmt_dt(dt: datetime) -> str:
    return dt.strftime(FMT)


PREF_FOR = {"message_new": "chat", "offer_new": "offers"}


def notify(db, user_id: int, type_: str, link: str = "", **params) -> None:
    """Bildirishnoma kod + parametrlar bilan saqlanadi; matnni frontend foydalanuvchi tilida chiqaradi.
    Foydalanuvchi o'chirgan tur (chat xabari, yangi taklif) yozilmaydi; buyurtma holati va xavfsizlik xabarlari doim keladi."""
    pref = PREF_FOR.get(type_)
    if pref:
        row = db.execute("SELECT prefs FROM users WHERE id = ?", (user_id,)).fetchone()
        try:
            if row and json.loads(row["prefs"] or "{}").get(pref) is False:
                return
        except ValueError:
            pass
    db.execute("INSERT INTO notifications (user_id, type, params, link) VALUES (?, ?, ?, ?)",
               (user_id, type_, json.dumps(params, ensure_ascii=False), link))


def notify_admins(db, type_: str, link: str = "", **params) -> None:
    from .site_settings import alert_enabled
    if not alert_enabled(db, type_):          # administrator sozlamalarda o'chirgan bildirishnoma turi
        return
    for r in db.execute("SELECT id FROM users WHERE role = 'admin' AND is_active = 1 AND deleted_at IS NULL").fetchall():
        notify(db, r["id"], type_, link, **params)


def audit(db, request: Request | None, action: str, target_type: str = "", target_id: int | None = None, **details) -> None:
    from .security import client_ip
    actor = getattr(request.state, "user", None) if request else None
    db.execute("INSERT INTO audit_logs (actor_id, action, target_type, target_id, details, ip) VALUES (?, ?, ?, ?, ?, ?)",
               (actor["id"] if actor else None, action, target_type, target_id,
                json.dumps(details, ensure_ascii=False) if details else None, client_ip(request) if request else None))


def bps_split(total: int, bps: int) -> tuple[int, int]:
    """Komissiya butun so'mda, yarim yuqoriga yaxlitlanadi. (komissiya, tozalovchi ulushi); yig'indisi = total."""
    commission = (total * bps + 5000) // 10000
    return commission, total - commission


def add_event(db, booking_id: int, type_: str, actor_id: int | None = None, note: str | None = None) -> None:
    db.execute("INSERT INTO booking_events (booking_id, type, note, actor_id) VALUES (?, ?, ?, ?)", (booking_id, type_, note, actor_id))
