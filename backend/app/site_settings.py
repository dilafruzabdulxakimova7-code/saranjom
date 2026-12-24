"""Sayt sozlamalari: guruhlar, tekshiruv, saqlash, ochiq qismi va tizim holati.
Har bir kalit kodda haqiqatan ishlatiladi (qoidalar buyurtma/ro'yxatdan o'tish/tasdiqlash oqimida, bildirishnomalar `notify_admins` da)."""
import json
import os
import platform
import time
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field

from . import persist
from .config import settings
from .db import DEFAULT_SETTINGS, get_setting
from .schemas import Strict

STARTED = time.time()
LANGS = Literal["uz", "ru", "en"]


class General(Strict):
    tagline_uz: str = Field(max_length=120)
    tagline_ru: str = Field(max_length=120)
    tagline_en: str = Field(max_length=120)
    default_language: LANGS
    allow_customer_signup: bool
    allow_cleaner_signup: bool
    maintenance: bool
    maintenance_uz: str = Field(max_length=200)
    maintenance_ru: str = Field(max_length=200)
    maintenance_en: str = Field(max_length=200)


class ContactInfo(Strict):
    phone: str = Field(max_length=30)
    email: str = Field(max_length=120)
    telegram: str = Field(max_length=60)
    instagram: str = Field(max_length=60)
    address_uz: str = Field(max_length=160)
    address_ru: str = Field(max_length=160)
    address_en: str = Field(max_length=160)
    hours_uz: str = Field(max_length=80)
    hours_ru: str = Field(max_length=80)
    hours_en: str = Field(max_length=80)


class BookingRules(Strict):
    min_lead_hours: int = Field(ge=0, le=72)
    max_days_ahead: int = Field(ge=1, le=365)
    work_start: int = Field(ge=0, le=23)
    work_end: int = Field(ge=1, le=24)
    free_cancel_hours: int = Field(ge=0, le=168)
    late_refund_percent: int = Field(ge=0, le=100)
    max_active_bookings: int = Field(ge=1, le=50)
    min_order_total: int = Field(ge=0, le=10_000_000)


class Commission(Strict):
    percent: float = Field(ge=0, le=50)


class MapRules(Strict):
    tracking_enabled: bool
    tracking_window_hours: int = Field(ge=1, le=24)
    tiles_enabled: bool


class Contracts(Strict):
    company_name: str = Field(min_length=1, max_length=120)
    company_inn: str = Field(max_length=20)
    company_address: str = Field(max_length=200)
    company_director: str = Field(max_length=80)
    company_bank: str = Field(max_length=200)
    offer_version: int = Field(ge=1, le=10_000)
    require_partner_agreement: bool


class CleanerRules(Strict):
    require_documents: bool


class AdminAlerts(Strict):
    admin_application: bool
    admin_complaint: bool
    admin_contact: bool


class Content(Strict):
    announcement_on: bool
    announcement_kind: Literal["info", "warn", "ok"]
    announcement_uz: str = Field(max_length=240)
    announcement_ru: str = Field(max_length=240)
    announcement_en: str = Field(max_length=240)
    terms_uz: str = Field(max_length=20000)
    terms_ru: str = Field(max_length=20000)
    terms_en: str = Field(max_length=20000)
    privacy_uz: str = Field(max_length=20000)
    privacy_ru: str = Field(max_length=20000)
    privacy_en: str = Field(max_length=20000)


GROUPS = {"general": General, "contact": ContactInfo, "booking": BookingRules, "commission": Commission, "cleaners": CleanerRules, "notifications": AdminAlerts, "map": MapRules, "contracts": Contracts, "content": Content}
ALERT_FOR = {"application_new": "admin_application", "complaint_new": "admin_complaint", "contact_new": "admin_contact"}


def raw(db, group: str) -> dict:
    return get_setting(db, group)


def view(db, group: str) -> dict:
    data = raw(db, group)
    if group == "commission":
        return {"percent": data["bps"] / 100}
    return {k: data[k] for k in GROUPS[group].model_fields}


def load_all(db) -> dict:
    return {g: view(db, g) for g in GROUPS}


def _write(db, group: str, value: dict) -> None:
    db.execute("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (group, json.dumps(value, ensure_ascii=False)))


def save(db, group: str, data: dict) -> list[str]:
    """Guruhni saqlaydi; o'zgargan kalitlar ro'yxatini qaytaradi (jurnalga qiymat emas, faqat nomlar yoziladi)."""
    before = view(db, group)
    if group == "commission":
        _write(db, group, {"bps": round(data["percent"] * 100)})     # eski buyurtmalar o'zgarmaydi: ularda komissiya nusxalangan
    else:
        _write(db, group, {**raw(db, group), **data})
    return [k for k in data if before.get(k) != data[k]]


def reset(db, group: str) -> None:
    _write(db, group, dict(DEFAULT_SETTINGS[group]))


def public_announcement(db) -> dict:
    c = raw(db, "content")
    if not c["announcement_on"] or not any(c[f"announcement_{l}"] for l in ("uz", "ru", "en")):
        return {"on": False}
    return {"on": True, "kind": c["announcement_kind"], **{f"text_{l}": c[f"announcement_{l}"] for l in ("uz", "ru", "en")}}


def document(db, doc: str, lang: str) -> str | None:
    c = raw(db, "content")
    return (c.get(f"{doc}_{lang}") or c.get(f"{doc}_uz") or None)


def alert_enabled(db, type_: str) -> bool:
    key = ALERT_FOR.get(type_)
    return True if key is None else bool(raw(db, "notifications").get(key, True))


def system_status(db) -> dict:
    """Faqat sir bo'lmagan ma'lumot: qaysi funksiya yoqilgan va baza holati. Kalit va parollar hech qachon kiritilmaydi."""
    count = lambda sql: db.execute(sql).fetchone()[0]  # noqa: E731
    try:
        size = settings.DB_PATH.stat().st_size // 1024
    except OSError:
        size = 0
    host = urlsplit(settings.PUBLIC_URL).hostname or ""
    return {
        "env": settings.ENV, "version": (os.getenv("RENDER_GIT_COMMIT", "")[:7] or "dev"), "python": platform.python_version(),
        "demo_mode": settings.DEMO_MODE, "demo_sandbox": settings.DEMO_SANDBOX, "payment_test_mode": settings.PAYMENT_TEST_MODE, "https": settings.PUBLIC_URL.startswith("https://"), "public_url": settings.PUBLIC_URL, "passkey_host": host,
        "email": {"configured": settings.email_enabled, "channel": "relay" if settings.EMAIL_RELAY_URL else "smtp" if settings.SMTP_HOST else None, "code_required": settings.email_code_required},
        "persistence": {"enabled": persist.enabled(), "last_ok": persist._state.get("last_ok"), "last_error": persist._state.get("last_error")},
        "security": {"cookie_secure": settings.COOKIE_SECURE, "trusted_proxy_hops": settings.TRUSTED_PROXY_HOPS, "client_ip_header": settings.CLIENT_IP_HEADER, "session_hours": settings.TOKEN_TTL_HOURS, "short_session_hours": settings.SHORT_SESSION_HOURS, "login_attempts": settings.LOGIN_ATTEMPTS, "login_window_sec": settings.LOGIN_WINDOW_SEC, "max_image_mb": settings.MAX_IMAGE_MB},
        "db_size_kb": size, "uptime_s": int(time.time() - STARTED),
        "counts": {"users": count("SELECT COUNT(*) FROM users WHERE deleted_at IS NULL"), "bookings": count("SELECT COUNT(*) FROM bookings"),
                   "cleaners": count("SELECT COUNT(*) FROM cleaner_profiles WHERE status = 'approved'"), "applications": count("SELECT COUNT(*) FROM cleaner_profiles WHERE status = 'pending'"),
                   "sessions": count("SELECT COUNT(*) FROM sessions WHERE revoked_at IS NULL"), "passkeys": count("SELECT COUNT(*) FROM passkeys"), "photos": count("SELECT COUNT(*) FROM booking_photos")},
    }
