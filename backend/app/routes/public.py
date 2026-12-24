"""Ommaviy qism: katalog, narx hisoblagich, tozalovchilar va sharhlar, aloqa."""
import json

from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.routing import Route

from ..db import PUBLIC_SETTINGS, get_db, get_setting, one, rows
from ..i18n import tr
from .. import demo, geo, sandbox, site_settings
from ..levels import level_for
from ..pricing import LIMITS, compute_quote
from ..schemas import ContactIn, QuoteIn
from ..security import client_ip, contact_limiter
from ..utils import notify_admins, ok, parse_body


def quote_for(db, service_id: int, area_id: int, rooms: int, bathrooms: int, extra_slugs: list[str]) -> tuple[dict, dict, dict, list[dict]]:
    """Narxni bazadagi joriy qiymatlar bo'yicha hisoblaydi. (quote, service, area, extras)."""
    service = one(db.execute("SELECT * FROM services WHERE id = ? AND is_active = 1", (service_id,)))
    if not service:
        raise HTTPException(422, tr("Xizmat topilmadi yoki faol emas"))
    area = one(db.execute("SELECT * FROM areas WHERE id = ? AND is_active = 1", (area_id,)))
    if not area:
        raise HTTPException(422, tr("Hudud topilmadi yoki faol emas"))
    slugs = list(dict.fromkeys(extra_slugs))
    extras = []
    if slugs:
        marks = ",".join("?" * len(slugs))
        extras = rows(db.execute(f"SELECT * FROM extras WHERE is_active = 1 AND slug IN ({marks})", slugs))
        if len(extras) != len(slugs):
            raise HTTPException(422, tr("Qo'shimcha xizmat topilmadi"))
    try:
        quote = compute_quote(service, rooms, bathrooms, extras, area["surcharge"])
    except ValueError:
        raise HTTPException(422, tr("Xonalar yoki hammomlar soni noto'g'ri"))
    return quote, service, area, extras


async def catalog(request: Request):
    with get_db() as db:
        services = rows(db.execute("SELECT id, slug, name_uz, name_ru, name_en, desc_uz, desc_ru, desc_en, icon, base_price, price_per_room, price_per_bathroom, "
                                   "base_minutes, minutes_per_room, minutes_per_bathroom FROM services WHERE is_active = 1 ORDER BY sort, id"))
        extras = rows(db.execute("SELECT id, slug, name_uz, name_ru, name_en, price, minutes FROM extras WHERE is_active = 1 ORDER BY sort, id"))
        areas = rows(db.execute("SELECT id, slug, name_uz, name_ru, name_en, surcharge, lat, lng FROM areas WHERE is_active = 1 ORDER BY sort, id"))
        for a in areas:
            a["lat"], a["lng"] = geo.area_center(a["slug"], a["lat"], a["lng"])
        sett = {k: get_setting(db, k) for k in PUBLIC_SETTINGS}
        sett["announcement"] = site_settings.public_announcement(db)
        stats = {
            "cleaners": db.execute("SELECT COUNT(*) FROM cleaner_profiles cp JOIN users u ON u.id = cp.user_id "
                                   "WHERE cp.status = 'approved' AND u.role = 'cleaner' AND u.is_active = 1").fetchone()[0],
            "completed": db.execute("SELECT COUNT(*) FROM bookings WHERE status = 'completed'").fetchone()[0],
            "rating": db.execute("SELECT ROUND(AVG(rating), 1) FROM reviews WHERE is_hidden = 0").fetchone()[0],
        }
    from ..config import settings
    return ok({"services": services, "extras": extras, "areas": areas, "settings": sett, "limits": LIMITS, "stats": stats,
               "payments": {"test_card": sandbox.payment_test_mode()}, "demo": demo.public() if settings.demo_login else False,
               "demo_tools": sandbox.demo_tools(), "sandbox": sandbox.active()})


async def legal_text(request: Request):
    """Shartlar va maxfiylik matni: administrator yozgan bo'lsa (tanlangan tilda, bo'lmasa o'zbekcha), aks holda null — brauzer tayyor matnni ko'rsatadi."""
    doc, lang = request.query_params.get("doc", ""), request.query_params.get("lang", "uz")
    if doc not in ("terms", "privacy"):
        raise HTTPException(404, tr("Topilmadi"))
    with get_db() as db:
        return ok({"text": site_settings.document(db, doc, lang if lang in ("uz", "ru", "en") else "uz")})


async def quote(request: Request):
    data = await parse_body(request, QuoteIn)
    with get_db() as db:
        q, service, area, extras = quote_for(db, data.service_id, data.area_id, data.rooms, data.bathrooms, data.extras)
    return ok(q)


async def public_cleaners(request: Request):
    """Faqat o'zi ommaga ko'rsatishga rozilik bergan tasdiqlangan tozalovchilar; telefon va email berilmaydi."""
    with get_db() as db:
        items = rows(db.execute("""
            SELECT u.full_name, cp.experience_years, cp.bio,
                   (SELECT ROUND(AVG(rating), 1) FROM reviews r WHERE r.cleaner_id = u.id AND r.is_hidden = 0) AS rating,
                   (SELECT COUNT(*) FROM reviews r WHERE r.cleaner_id = u.id AND r.is_hidden = 0) AS rating_count,
                   (SELECT COUNT(*) FROM bookings b WHERE b.cleaner_id = u.id AND b.status = 'completed') AS completed
            FROM cleaner_profiles cp JOIN users u ON u.id = cp.user_id
            WHERE cp.status = 'approved' AND cp.show_publicly = 1 AND u.role = 'cleaner' AND u.is_active = 1 AND u.deleted_at IS NULL
            ORDER BY completed DESC LIMIT 12"""))
    for it in items:   # ommaviy joyda faqat ism va familiyaning bosh harfi
        it["level"] = level_for(it["completed"], it["rating"], it["rating_count"])
        parts = it["full_name"].split()
        it["name"] = parts[0] + (f" {parts[1][0]}." if len(parts) > 1 else "")
        del it["full_name"]
    return ok({"items": items})


async def testimonials(request: Request):
    """Mijoz ommaga ko'rsatishga rozi bo'lgan va admin tanlagan sharhlar."""
    with get_db() as db:
        items = rows(db.execute("""
            SELECT r.rating, r.comment, u.full_name FROM reviews r JOIN users u ON u.id = r.customer_id
            WHERE r.is_hidden = 0 AND r.is_featured = 1 AND r.publish_ok = 1 AND r.comment IS NOT NULL ORDER BY r.id DESC LIMIT 6"""))
    for it in items:
        parts = it["full_name"].split()
        it["name"] = parts[0] + (f" {parts[1][0]}." if len(parts) > 1 else "")
        del it["full_name"]
    return ok({"items": items})


async def contact(request: Request):
    if not contact_limiter.hit(client_ip(request)):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    data = await parse_body(request, ContactIn)
    with get_db() as db:
        db.execute("INSERT INTO contact_messages (name, contact, message) VALUES (?, ?, ?)", (data.name, data.contact, data.message))
        notify_admins(db, "contact_new", "/#/admin/messages", name=data.name)
    return ok(status=201)


routes = [
    Route("/api/catalog", catalog, methods=["GET"]),
    Route("/api/quote", quote, methods=["POST"]),
    Route("/api/public/content", legal_text, methods=["GET"]),
    Route("/api/public/cleaners", public_cleaners, methods=["GET"]),
    Route("/api/public/testimonials", testimonials, methods=["GET"]),
    Route("/api/contact", contact, methods=["POST"]),
]
