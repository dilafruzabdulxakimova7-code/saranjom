"""Narx hisobi va buyurtma qoidalari — yagona haqiqat manbai (server hisoblaydi, brauzer faqat ko'rsatadi)."""
from datetime import datetime, timedelta

from .utils import FMT, now_local, parse_dt

LIMITS = {"min_rooms": 1, "max_rooms": 20, "min_bathrooms": 0, "max_bathrooms": 10}


def compute_quote(service: dict, rooms: int, bathrooms: int, extras: list[dict], area_surcharge: int = 0) -> dict:
    """service/extras — baza qatorlari. Qaytaradi: total, duration_min, lines."""
    if not LIMITS["min_rooms"] <= rooms <= LIMITS["max_rooms"]:
        raise ValueError("rooms")
    if not LIMITS["min_bathrooms"] <= bathrooms <= LIMITS["max_bathrooms"]:
        raise ValueError("bathrooms")
    uniq = list({e["slug"]: e for e in extras}.values())
    lines = [
        {"code": "base", "amount": service["base_price"]},
        {"code": "rooms", "amount": rooms * service["price_per_room"]},
        {"code": "bathrooms", "amount": bathrooms * service["price_per_bathroom"]},
        *[{"code": "extra", "ref": e["slug"], "amount": e["price"]} for e in uniq],
        {"code": "area", "amount": area_surcharge},
    ]
    visible = [l for l in lines if l["code"] == "base" or l["amount"] > 0]
    minutes = (service["base_minutes"] + rooms * service["minutes_per_room"] + bathrooms * service["minutes_per_bathroom"]
               + sum(e["minutes"] for e in uniq))
    return {"total": sum(l["amount"] for l in visible), "duration_min": -(-minutes // 15) * 15, "lines": visible}


def check_schedule(start: datetime, rules: dict, now: datetime | None = None) -> str | None:
    """None — vaqt yaroqli; aks holda sabab kodi."""
    now = now or now_local()
    if start.minute % 30 != 0:
        return "bad_slot"
    if start < now + timedelta(hours=rules["min_lead_hours"]):
        return "too_soon"
    if start > now + timedelta(days=rules["max_days_ahead"]):
        return "too_far"
    minutes = start.hour * 60 + start.minute
    if minutes < rules["work_start"] * 60 or minutes > rules["work_end"] * 60 - 60:
        return "outside_hours"
    return None


# amal -> rol -> {joriy holat: yangi holat}
TRANSITIONS = {
    "accept": {"cleaner": {"pending": "accepted"}},
    "release": {"cleaner": {"accepted": "pending"}},
    "start": {"cleaner": {"accepted": "in_progress"}},
    "complete": {"cleaner": {"in_progress": "completed"}},
    "cancel": {
        "customer": {"pending": "cancelled", "accepted": "cancelled"},
        "admin": {"pending": "cancelled", "accepted": "cancelled", "in_progress": "cancelled"},
    },
}
START_EARLY_MINUTES = 60   # ishni boshlash vaqtidan 1 soat oldin ham boshlash mumkin


def next_status(action: str, current: str, role: str) -> str | None:
    return TRANSITIONS.get(action, {}).get(role, {}).get(current)


def overlaps(a_start: str, a_end: str, b_start: str, b_end: str) -> bool:
    return a_start < b_end and b_start < a_end


def end_time(start: str, minutes: int) -> str:
    return (parse_dt(start) + timedelta(minutes=minutes)).strftime(FMT)
