"""Administrator: panel, foydalanuvchilar, arizalar, katalog, sozlamalar, sharhlar, shikoyatlar, to'lovlar, audit."""
import csv
import io
import json
import sqlite3
from datetime import datetime, timedelta

from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import Response
from starlette.routing import Route

from .. import analytics, channels, persist, site_settings
from ..levels import progress
from ..config import settings
from ..db import get_db, get_setting, one, rows
from ..i18n import tr
from ..schemas import (AreaIn, BlockIn, ComplaintResolveIn, ExtraIn, HideIn, RejectIn, RoleIn, ServiceIn, SettingsIn)
from ..security import client_ip, require, revoke_user_sessions, test_email_limiter
from ..utils import audit, fmt_dt, now_local, notify, ok, parse_body, path_int, q_int, q_str

admin_only = require("admin")


@admin_only
async def dashboard(request: Request):
    now = now_local()
    with get_db() as db:
        t = one(db.execute("""SELECT
            SUM(status = 'pending') AS pending, SUM(status = 'accepted') AS accepted, SUM(status = 'in_progress') AS in_progress,
            SUM(status = 'completed') AS completed, SUM(status = 'cancelled') AS cancelled,
            COALESCE(SUM(CASE WHEN status = 'completed' THEN price_total END), 0) AS revenue,
            COALESCE(SUM(CASE WHEN status = 'completed' THEN commission END), 0) AS commission,
            SUM(substr(scheduled_at, 1, 10) = ? AND status != 'cancelled') AS today
            FROM bookings""", (now.strftime("%Y-%m-%d"),)))
        totals = {k: (v or 0) for k, v in t.items()}
        totals["customers"] = db.execute("SELECT COUNT(*) FROM users WHERE role = 'customer' AND deleted_at IS NULL").fetchone()[0]
        totals["cleaners"] = db.execute("SELECT COUNT(*) FROM cleaner_profiles cp JOIN users u ON u.id = cp.user_id WHERE cp.status = 'approved' AND u.role = 'cleaner' AND u.is_active = 1").fetchone()[0]
        totals["applications"] = db.execute("SELECT COUNT(*) FROM cleaner_profiles WHERE status = 'pending'").fetchone()[0]
        totals["open_complaints"] = db.execute("SELECT COUNT(*) FROM complaints WHERE status IN ('open', 'in_review')").fetchone()[0]
        # Diqqat talab qiladi: boshlanishiga 6 soatdan kam qolgan, hali tozalovchisiz buyurtmalar
        soon = fmt_dt(now + timedelta(hours=6))
        totals["unstaffed_soon"] = db.execute("SELECT COUNT(*) FROM bookings WHERE status = 'pending' AND scheduled_at <= ?", (soon,)).fetchone()[0]
        totals["messages"] = db.execute("SELECT COUNT(*) FROM contact_messages WHERE is_handled = 0").fetchone()[0]
        rating = one(db.execute("SELECT ROUND(AVG(rating), 2) AS avg, COUNT(*) AS n FROM reviews WHERE is_hidden = 0"))
        start = (now - timedelta(days=13)).strftime("%Y-%m-%d")
        daily_map = {r["d"]: r for r in db.execute("SELECT substr(scheduled_at, 1, 10) AS d, COUNT(*) AS n, COALESCE(SUM(price_total), 0) AS total "
                                                   "FROM bookings WHERE status != 'cancelled' AND substr(scheduled_at, 1, 10) >= ? GROUP BY d", (start,)).fetchall()}
        daily = []
        for i in range(14):
            d = (now - timedelta(days=13 - i)).strftime("%Y-%m-%d")
            r = daily_map.get(d)
            daily.append({"key": d, "count": r["n"] if r else 0, "total": r["total"] if r else 0})
        recent = rows(db.execute("SELECT e.type, e.created_at, e.booking_id, b.service_name_uz, b.service_name_ru, b.service_name_en FROM booking_events e "
                                 "JOIN bookings b ON b.id = e.booking_id ORDER BY e.id DESC LIMIT 8"))
        by_service = rows(db.execute("SELECT service_name_uz AS name_uz, service_name_ru AS name_ru, MAX(service_name_en) AS name_en, COUNT(*) AS count, COALESCE(SUM(price_total), 0) AS total "
                                     "FROM bookings WHERE status != 'cancelled' GROUP BY service_id ORDER BY count DESC LIMIT 8"))
        by_area = rows(db.execute("SELECT area_name_uz AS name_uz, area_name_ru AS name_ru, MAX(area_name_en) AS name_en, COUNT(*) AS count, COALESCE(SUM(price_total), 0) AS total "
                                  "FROM bookings WHERE status != 'cancelled' GROUP BY area_id ORDER BY count DESC LIMIT 8"))
    return ok({"totals": totals, "rating": rating, "daily": daily, "by_service": by_service, "by_area": by_area, "recent": recent,
               "attention": totals["unstaffed_soon"] + totals["applications"] + totals["open_complaints"] + totals["messages"]})


@admin_only
async def analytics_view(request: Request):
    try:
        days = int(request.query_params.get("days", "30"))
        with get_db() as db:
            data = analytics.build(db, days, now_local().date())
    except ValueError:
        raise HTTPException(422, tr("Qiymat noto'g'ri"))
    return ok(data)


@admin_only
async def analytics_jobs(request: Request):
    q = request.query_params
    try:
        with get_db() as db:
            items = analytics.jobs(db, int(q.get("days", "30")), now_local().date(), q.get("kind", "jobs"),
                                   int(q["weekday"]) if q.get("weekday") else None, int(q["hour"]) if q.get("hour") else None, q.get("date"))
    except ValueError:
        raise HTTPException(422, tr("Qiymat noto'g'ri"))
    return ok({"items": items})


@admin_only
async def users(request: Request):
    role, q = q_str(request, "role", 20), q_str(request, "q", 60)
    where, params = ["deleted_at IS NULL"], []
    if role in ("customer", "cleaner", "admin"):
        where.append("role = ?"); params.append(role)
    if q:
        where.append("(full_name LIKE ? OR email LIKE ? OR phone LIKE ?)"); params += [f"%{q}%"] * 3
    limit, offset = q_int(request, "limit", 50, 1, 100), q_int(request, "offset", 0, 0)
    with get_db() as db:
        items = rows(db.execute(f"""SELECT id, full_name, email, phone, role, is_active, block_reason, is_demo, created_at,
            (SELECT COUNT(*) FROM bookings b WHERE b.customer_id = users.id OR b.cleaner_id = users.id) AS bookings
            FROM users WHERE {' AND '.join(where)} ORDER BY id DESC LIMIT ? OFFSET ?""", (*params, limit, offset)))
        total = db.execute(f"SELECT COUNT(*) FROM users WHERE {' AND '.join(where)}", params).fetchone()[0]
    return ok({"items": items, "total": total})


@admin_only
async def user_detail(request: Request):
    with get_db() as db:
        u = one(db.execute("SELECT id, full_name, email, phone, role, lang, is_active, block_reason, is_demo, created_at FROM users WHERE id = ? AND deleted_at IS NULL", (path_int(request),)))
        if not u:
            raise HTTPException(404, tr("Foydalanuvchi topilmadi"))
        u["bookings"] = rows(db.execute("SELECT id, status, service_name_uz, service_name_ru, service_name_en, scheduled_at, price_total FROM bookings "
                                        "WHERE customer_id = ? OR cleaner_id = ? ORDER BY id DESC LIMIT 20", (u["id"], u["id"])))
        u["complaints"] = db.execute("SELECT COUNT(*) FROM complaints WHERE against_id = ? OR author_id = ?", (u["id"], u["id"])).fetchone()[0]
        if u["role"] == "cleaner":
            u["cleaner"] = one(db.execute("SELECT status, experience_years, bio, is_available, show_publicly, reject_reason FROM cleaner_profiles WHERE user_id = ?", (u["id"],)))
            u["rating"] = one(db.execute("SELECT ROUND(AVG(rating), 1) AS avg, COUNT(*) AS n FROM reviews WHERE cleaner_id = ? AND is_hidden = 0", (u["id"],)))
            st = one(db.execute("SELECT COUNT(*) AS bookings, COALESCE(SUM(status = 'completed'), 0) AS completed, COALESCE(SUM(CASE WHEN status = 'completed' THEN cleaner_payout END), 0) AS earned "
                                "FROM bookings WHERE cleaner_id = ?", (u["id"],)))
            u["stats"] = st
            u["level"] = progress(st["completed"], u["rating"]["avg"], u["rating"]["n"])
            u["areas"] = [r["area_id"] for r in db.execute("SELECT area_id FROM cleaner_areas WHERE user_id = ?", (u["id"],)).fetchall()]
            u["documents"] = rows(db.execute("SELECT id, kind FROM cleaner_documents WHERE user_id = ? ORDER BY id", (u["id"],)))
        else:
            u["stats"] = one(db.execute("SELECT COUNT(*) AS bookings, COALESCE(SUM(status = 'completed'), 0) AS completed, COALESCE(SUM(CASE WHEN status = 'completed' THEN price_total END), 0) AS spent "
                                        "FROM bookings WHERE customer_id = ?", (u["id"],)))
        u["last_seen"] = db.execute("SELECT MAX(last_seen) FROM sessions WHERE user_id = ?", (u["id"],)).fetchone()[0]
    return ok({"user": u})


@admin_only
async def block_user(request: Request):
    me = request.state.user
    data = await parse_body(request, BlockIn)
    uid = path_int(request)
    if uid == me["id"]:
        raise HTTPException(409, tr("O'zingizni bloklab bo'lmaydi"))
    with get_db(immediate=True) as db:
        u = one(db.execute("SELECT id, role FROM users WHERE id = ? AND deleted_at IS NULL", (uid,)))
        if not u:
            raise HTTPException(404, tr("Foydalanuvchi topilmadi"))
        if data.blocked and not data.reason:
            raise HTTPException(422, tr("Bloklash sababini yozing"))
        db.execute("UPDATE users SET is_active = ?, block_reason = ? WHERE id = ?", (0 if data.blocked else 1, data.reason if data.blocked else None, uid))
        if data.blocked:
            revoke_user_sessions(db, uid)
            db.execute("DELETE FROM booking_locations WHERE cleaner_id = ?", (uid,))
            # Bloklangan tozalovchining hali boshlanmagan ishlari boshqalarga ochiladi
            for b in db.execute("SELECT id, customer_id FROM bookings WHERE cleaner_id = ? AND status = 'accepted'", (uid,)).fetchall():
                db.execute("UPDATE bookings SET cleaner_id = NULL, status = 'pending' WHERE id = ?", (b["id"],))
                notify(db, b["customer_id"], "booking_released", f"/#/customer/bookings/{b['id']}", number=b["id"])
        audit(db, request, "user_blocked" if data.blocked else "user_unblocked", "user", uid, reason=data.reason)
    return ok()


@admin_only
async def set_role(request: Request):
    me = request.state.user
    data = await parse_body(request, RoleIn)
    uid = path_int(request)
    if uid == me["id"]:
        raise HTTPException(409, tr("O'z rolingizni o'zgartirib bo'lmaydi"))
    with get_db(immediate=True) as db:
        u = one(db.execute("SELECT id, role FROM users WHERE id = ? AND deleted_at IS NULL", (uid,)))
        if not u:
            raise HTTPException(404, tr("Foydalanuvchi topilmadi"))
        if u["role"] != data.role:
            active = db.execute("SELECT COUNT(*) FROM bookings WHERE status IN ('pending', 'accepted', 'in_progress') AND (customer_id = ? OR cleaner_id = ?)", (uid, uid)).fetchone()[0]
            if active:
                raise HTTPException(409, tr("Foydalanuvchida faol buyurtmalar bor. Rolni o'zgartirib bo'lmaydi"))
        db.execute("UPDATE users SET role = ? WHERE id = ?", (data.role, uid))
        if data.role == "cleaner":
            db.execute("INSERT OR IGNORE INTO cleaner_profiles (user_id, status) VALUES (?, 'approved')", (uid,))
        revoke_user_sessions(db, uid)      # yangi rol bilan qayta kirish kerak
        audit(db, request, "role_changed", "user", uid, role=data.role)
    return ok()


# ---------------- Tozalovchi arizalari ----------------
@admin_only
async def cleaners(request: Request):
    status = q_str(request, "status", 12)
    where, params = "1 = 1", []
    if status in ("pending", "approved", "rejected"):
        where, params = "cp.status = ?", [status]
    with get_db() as db:
        items = rows(db.execute(f"""SELECT u.id, u.full_name, u.email, u.phone, u.is_active, u.created_at, cp.status, cp.experience_years, cp.bio, cp.reject_reason,
            cp.is_available, cp.show_publicly,
            (SELECT ROUND(AVG(rating), 1) FROM reviews r WHERE r.cleaner_id = u.id AND r.is_hidden = 0) AS rating,
            (SELECT COUNT(*) FROM bookings b WHERE b.cleaner_id = u.id AND b.status = 'completed') AS completed,
            (SELECT COUNT(*) FROM bookings b WHERE b.cleaner_id = u.id AND b.status IN ('accepted', 'in_progress')) AS active_jobs,
            (SELECT COALESCE(SUM(cleaner_payout), 0) FROM bookings b WHERE b.cleaner_id = u.id AND b.status = 'completed') AS earned
            FROM cleaner_profiles cp JOIN users u ON u.id = cp.user_id WHERE u.deleted_at IS NULL AND {where} ORDER BY cp.status = 'pending' DESC, u.id DESC LIMIT 200""", params))
        for it in items:
            it["areas"] = [r["area_id"] for r in db.execute("SELECT area_id FROM cleaner_areas WHERE user_id = ?", (it["id"],)).fetchall()]
            it["documents"] = rows(db.execute("SELECT id, kind FROM cleaner_documents WHERE user_id = ? ORDER BY id", (it["id"],)))
    return ok({"items": items})


@admin_only
async def approve_cleaner(request: Request):
    uid = path_int(request)
    with get_db(immediate=True) as db:
        if site_settings.raw(db, "cleaners")["require_documents"]:
            have = {r["kind"] for r in db.execute("SELECT kind FROM cleaner_documents WHERE user_id = ?", (uid,)).fetchall()}
            if not {"id_card", "photo"} <= have:
                raise HTTPException(409, tr("Tasdiqlashdan oldin shaxsni tasdiqlovchi hujjat va fotosurat yuklanishi kerak"))
        if db.execute("UPDATE cleaner_profiles SET status = 'approved', reject_reason = NULL WHERE user_id = ?", (uid,)).rowcount != 1:
            raise HTTPException(404, tr("Ariza topilmadi"))
        notify(db, uid, "application_approved", "/#/cleaner")
        audit(db, request, "cleaner_approved", "user", uid)
    return ok()


@admin_only
async def reject_cleaner(request: Request):
    uid = path_int(request)
    data = await parse_body(request, RejectIn)
    with get_db(immediate=True) as db:
        if db.execute("UPDATE cleaner_profiles SET status = 'rejected', reject_reason = ? WHERE user_id = ?", (data.reason, uid)).rowcount != 1:
            raise HTTPException(404, tr("Ariza topilmadi"))
        notify(db, uid, "application_rejected", "/#/cleaner", reason=data.reason)
        audit(db, request, "cleaner_rejected", "user", uid, reason=data.reason)
    return ok()


# ---------------- Katalog ----------------
def _crud(table: str, model, cols: tuple[str, ...], label: str):
    @admin_only
    async def list_(request: Request):
        with get_db() as db:
            return ok({"items": rows(db.execute(f"SELECT * FROM {table} ORDER BY sort, id"))})

    @admin_only
    async def create(request: Request):
        data = await parse_body(request, model)
        try:
            with get_db(immediate=True) as db:
                nxt = db.execute(f"SELECT COALESCE(MAX(sort), 0) + 1 FROM {table}").fetchone()[0]
                cur = db.execute(f"INSERT INTO {table} ({', '.join(cols)}, sort) VALUES ({', '.join('?' * (len(cols) + 1))})",
                                 (*[int(getattr(data, c)) if isinstance(getattr(data, c), bool) else getattr(data, c) for c in cols], nxt))
                audit(db, request, f"{label}_created", label, cur.lastrowid)
        except sqlite3.IntegrityError:
            raise HTTPException(409, tr("Bu nom (slug) allaqachon mavjud"))
        return ok({"id": cur.lastrowid}, 201)

    @admin_only
    async def update(request: Request):
        data = await parse_body(request, model)
        rid = path_int(request)
        try:
            with get_db(immediate=True) as db:
                cur = db.execute(f"UPDATE {table} SET {', '.join(c + ' = ?' for c in cols)} WHERE id = ?",
                                 (*[int(getattr(data, c)) if isinstance(getattr(data, c), bool) else getattr(data, c) for c in cols], rid))
                if cur.rowcount != 1:
                    raise HTTPException(404, tr("Topilmadi"))
                audit(db, request, f"{label}_updated", label, rid)
        except sqlite3.IntegrityError:
            raise HTTPException(409, tr("Bu nom (slug) allaqachon mavjud"))
        return ok()
    return list_, create, update


SERVICE_COLS = ("slug", "name_uz", "name_ru", "name_en", "desc_uz", "desc_ru", "desc_en", "icon", "base_price", "price_per_room", "price_per_bathroom",
                "base_minutes", "minutes_per_room", "minutes_per_bathroom", "is_active")
svc_list, svc_create, svc_update = _crud("services", ServiceIn, SERVICE_COLS, "service")
ext_list, ext_create, ext_update = _crud("extras", ExtraIn, ("slug", "name_uz", "name_ru", "name_en", "price", "minutes", "is_active"), "extra")
area_list, area_create, area_update = _crud("areas", AreaIn, ("slug", "name_uz", "name_ru", "name_en", "surcharge", "is_active"), "area")


@admin_only
async def get_settings(request: Request):
    with get_db() as db:
        b, c, com = get_setting(db, "booking"), get_setting(db, "contact"), get_setting(db, "commission")
    legacy = ("min_lead_hours", "max_days_ahead", "work_start", "work_end", "free_cancel_hours")      # eski forma faqat shu maydonlarni biladi
    return ok({"commission_percent": com["bps"] / 100, **{k: b[k] for k in legacy}, **{k: c[k] for k in ("phone", "email", "telegram")}})


@admin_only
async def put_settings(request: Request):
    data = await parse_body(request, SettingsIn)
    if data.work_end <= data.work_start:
        raise HTTPException(422, tr("Ish vaqti tugashi boshlanishidan keyin bo'lishi kerak"))
    with get_db(immediate=True) as db:
        put = lambda k, v: db.execute("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (k, json.dumps(v)))
        put("booking", {**get_setting(db, "booking"), "min_lead_hours": data.min_lead_hours, "max_days_ahead": data.max_days_ahead, "work_start": data.work_start,
                        "work_end": data.work_end, "free_cancel_hours": data.free_cancel_hours})
        put("contact", {**get_setting(db, "contact"), "phone": data.phone, "email": data.email, "telegram": data.telegram})
        put("commission", {"bps": round(data.commission_percent * 100)})   # eski buyurtmalar o'zgarmaydi: ularda komissiya nusxalangan
        audit(db, request, "settings_updated", "settings", None)
    return ok()


# ---------------- Sozlamalar guruhlari va tizim holati ----------------
@admin_only
async def settings_all(request: Request):
    with get_db() as db:
        return ok({"groups": site_settings.load_all(db)})


@admin_only
async def settings_put(request: Request):
    group = request.path_params["group"]
    if group not in site_settings.GROUPS:
        raise HTTPException(404, tr("Sozlamalar guruhi topilmadi"))
    values = (await parse_body(request, site_settings.GROUPS[group])).model_dump()
    if group == "booking" and values["work_end"] <= values["work_start"]:
        raise HTTPException(422, tr("Ish vaqti tugashi boshlanishidan keyin bo'lishi kerak"))
    with get_db(immediate=True) as db:
        changed = site_settings.save(db, group, values)
        audit(db, request, "settings_updated", "settings", None, group=group, keys=changed)     # qiymat emas, faqat nomlar
        return ok({"group": site_settings.view(db, group)})


@admin_only
async def settings_reset(request: Request):
    group = request.path_params["group"]
    if group not in site_settings.GROUPS:
        raise HTTPException(404, tr("Sozlamalar guruhi topilmadi"))
    with get_db(immediate=True) as db:
        site_settings.reset(db, group)
        audit(db, request, "settings_reset", "settings", None, group=group)
        return ok({"group": site_settings.view(db, group)})


@admin_only
async def system_view(request: Request):
    with get_db() as db:
        return ok({**site_settings.system_status(db), "your_ip": client_ip(request)})      # joylashgandan keyin proksi sozlamasini tekshirish uchun


@admin_only
async def system_test_email(request: Request):
    user = request.state.user
    if not settings.email_enabled:
        return ok({"sent": False, "configured": False})
    if not test_email_limiter.hit(f"u{user['id']}"):
        raise HTTPException(429, tr("Juda ko'p urinish. Keyinroq qayta urinib ko'ring"))
    sent = await run_in_threadpool(channels.send_email, user["email"], "SARANJOM: test", "Bu SARANJOM'dan sinov xati. Agar o'qiyotgan bo'lsangiz, email yuborish ishlayapti.")
    return ok({"sent": bool(sent), "configured": True})


@admin_only
async def system_backup(request: Request):
    if not persist.enabled():
        return ok({"enabled": False, "ok": False})
    return ok({"enabled": True, "ok": bool(await run_in_threadpool(persist.backup_now, True))})


# ---------------- Sharhlar, shikoyatlar, to'lovlar, audit, xabarlar ----------------
@admin_only
async def reviews(request: Request):
    with get_db() as db:
        items = rows(db.execute("""SELECT r.id, r.booking_id, r.rating, r.comment, r.is_hidden, r.is_featured, r.publish_ok, r.created_at,
            cu.full_name AS customer, cl.full_name AS cleaner FROM reviews r JOIN users cu ON cu.id = r.customer_id JOIN users cl ON cl.id = r.cleaner_id
            ORDER BY r.id DESC LIMIT 100"""))
    return ok({"items": items})


@admin_only
async def moderate_review(request: Request):
    data = await parse_body(request, HideIn)
    rid = path_int(request)
    with get_db(immediate=True) as db:
        r = one(db.execute("SELECT * FROM reviews WHERE id = ?", (rid,)))
        if not r:
            raise HTTPException(404, tr("Topilmadi"))
        hidden = r["is_hidden"] if data.hidden is None else int(data.hidden)
        featured = r["is_featured"] if data.featured is None else int(data.featured)
        if featured and not r["publish_ok"]:
            raise HTTPException(409, tr("Mijoz bu sharhni ommaga ko'rsatishga rozilik bermagan"))
        db.execute("UPDATE reviews SET is_hidden = ?, is_featured = ? WHERE id = ?", (hidden, 0 if hidden else featured, rid))
        audit(db, request, "review_moderated", "review", rid, hidden=hidden, featured=featured)
    return ok()


@admin_only
async def complaints(request: Request):
    status = q_str(request, "status", 12)
    where, params = ("c.status = ?", [status]) if status in ("open", "in_review", "resolved", "rejected") else ("1 = 1", [])
    with get_db() as db:
        items = rows(db.execute(f"""SELECT c.id, c.booking_id, c.reason, c.status, c.resolution, c.created_at, au.full_name AS author, ag.full_name AS against,
            au.id AS author_id, ag.id AS against_id FROM complaints c JOIN users au ON au.id = c.author_id LEFT JOIN users ag ON ag.id = c.against_id
            WHERE {where} ORDER BY c.status IN ('open', 'in_review') DESC, c.id DESC LIMIT 100""", params))
    return ok({"items": items})


@admin_only
async def resolve_complaint(request: Request):
    data = await parse_body(request, ComplaintResolveIn)
    cid = path_int(request)
    if data.status in ("resolved", "rejected") and not data.resolution:
        raise HTTPException(422, tr("Qaror matnini yozing"))
    with get_db(immediate=True) as db:
        c = one(db.execute("SELECT * FROM complaints WHERE id = ?", (cid,)))
        if not c:
            raise HTTPException(404, tr("Topilmadi"))
        db.execute("UPDATE complaints SET status = ?, resolution = ?, resolved_at = CASE WHEN ? IN ('resolved', 'rejected') THEN datetime('now') END WHERE id = ?",
                   (data.status, data.resolution, data.status, cid))
        author = db.execute("SELECT role FROM users WHERE id = ?", (c["author_id"],)).fetchone()
        base = "/#/cleaner/jobs" if author and author["role"] == "cleaner" else "/#/customer/bookings"
        notify(db, c["author_id"], "complaint_update", f"{base}/{c['booking_id']}", number=c["booking_id"], status=data.status)
        audit(db, request, "complaint_updated", "complaint", cid, status=data.status)
    return ok()


@admin_only
async def payments(request: Request):
    with get_db() as db:
        items = rows(db.execute("SELECT p.id, p.booking_id, p.provider, p.amount, p.status, p.created_at, u.full_name AS customer FROM payments p "
                                "JOIN bookings b ON b.id = p.booking_id JOIN users u ON u.id = b.customer_id ORDER BY p.id DESC LIMIT 100"))
    return ok({"items": items})


@admin_only
async def audit_log(request: Request):
    with get_db() as db:
        items = rows(db.execute("SELECT a.id, a.action, a.target_type, a.target_id, a.details, a.created_at, u.full_name AS actor FROM audit_logs a "
                                "LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT 100"))
    return ok({"items": items})


@admin_only
async def contact_messages(request: Request):
    with get_db() as db:
        items = rows(db.execute("SELECT * FROM contact_messages ORDER BY is_handled, id DESC LIMIT 100"))
    return ok({"items": items})


@admin_only
async def handle_message(request: Request):
    with get_db() as db:
        db.execute("UPDATE contact_messages SET is_handled = 1 WHERE id = ?", (path_int(request),))
    return ok()


# ---------------- Hisobot ----------------
REPORT_COLUMNS = ("id", "scheduled_at", "status", "service", "area", "customer", "cleaner", "price_total", "commission", "cleaner_payout", "payment_method", "payment_status")


def _cell(value) -> str:
    """Excel/Sheets formula sifatida bajarmasligi uchun xavfli belgi bilan boshlangan matn ' bilan yoziladi."""
    text = "" if value is None else str(value)
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


@admin_only
async def bookings_report(request: Request):
    where, params = ["1 = 1"], []
    for name, op, suffix in (("from", ">=", " 00:00"), ("to", "<=", " 23:59")):
        value = q_str(request, name, 10)
        if value:
            try:
                datetime.strptime(value, "%Y-%m-%d")
            except ValueError:
                raise HTTPException(422, tr("Sana noto'g'ri"))
            where.append(f"b.scheduled_at {op} ?"); params.append(value + suffix)
    with get_db() as db:
        items = db.execute(f"""SELECT b.id, b.scheduled_at, b.status, b.service_name_uz AS service, b.area_name_uz AS area, cu.full_name AS customer,
            cl.full_name AS cleaner, b.price_total, b.commission, b.cleaner_payout, b.payment_method, b.payment_status
            FROM bookings b JOIN users cu ON cu.id = b.customer_id LEFT JOIN users cl ON cl.id = b.cleaner_id
            WHERE {' AND '.join(where)} ORDER BY b.scheduled_at DESC LIMIT 10000""", params).fetchall()
        audit(db, request, "report_downloaded", "report", None, rows=len(items))
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(REPORT_COLUMNS)
    writer.writerows([_cell(r[c]) for c in REPORT_COLUMNS] for r in items)
    name = f"saranjom-buyurtmalar-{now_local():%Y-%m-%d}.csv"
    return Response(out.getvalue().encode("utf-8-sig"), media_type="text/csv; charset=utf-8", headers={"content-disposition": f'attachment; filename="{name}"'})


routes = [
    Route("/api/admin/reports/bookings.csv", bookings_report, methods=["GET"]),
    Route("/api/admin/dashboard", dashboard, methods=["GET"]),
    Route("/api/admin/analytics", analytics_view, methods=["GET"]),
    Route("/api/admin/analytics/jobs", analytics_jobs, methods=["GET"]),
    Route("/api/admin/users", users, methods=["GET"]),
    Route("/api/admin/users/{id}", user_detail, methods=["GET"]),
    Route("/api/admin/users/{id}/block", block_user, methods=["POST"]),
    Route("/api/admin/users/{id}/role", set_role, methods=["POST"]),
    Route("/api/admin/cleaners", cleaners, methods=["GET"]),
    Route("/api/admin/cleaners/{id}/approve", approve_cleaner, methods=["POST"]),
    Route("/api/admin/cleaners/{id}/reject", reject_cleaner, methods=["POST"]),
    Route("/api/admin/services", svc_list, methods=["GET"]),
    Route("/api/admin/services", svc_create, methods=["POST"]),
    Route("/api/admin/services/{id}", svc_update, methods=["PUT"]),
    Route("/api/admin/extras", ext_list, methods=["GET"]),
    Route("/api/admin/extras", ext_create, methods=["POST"]),
    Route("/api/admin/extras/{id}", ext_update, methods=["PUT"]),
    Route("/api/admin/areas", area_list, methods=["GET"]),
    Route("/api/admin/areas", area_create, methods=["POST"]),
    Route("/api/admin/areas/{id}", area_update, methods=["PUT"]),
    Route("/api/admin/settings/all", settings_all, methods=["GET"]),
    Route("/api/admin/settings/{group}/reset", settings_reset, methods=["POST"]),
    Route("/api/admin/settings/{group}", settings_put, methods=["PUT"]),
    Route("/api/admin/system", system_view, methods=["GET"]),
    Route("/api/admin/system/test-email", system_test_email, methods=["POST"]),
    Route("/api/admin/system/backup", system_backup, methods=["POST"]),
    Route("/api/admin/settings", get_settings, methods=["GET"]),
    Route("/api/admin/settings", put_settings, methods=["PUT"]),
    Route("/api/admin/reviews", reviews, methods=["GET"]),
    Route("/api/admin/reviews/{id}", moderate_review, methods=["POST"]),
    Route("/api/admin/complaints", complaints, methods=["GET"]),
    Route("/api/admin/complaints/{id}", resolve_complaint, methods=["POST"]),
    Route("/api/admin/payments", payments, methods=["GET"]),
    Route("/api/admin/audit", audit_log, methods=["GET"]),
    Route("/api/admin/messages", contact_messages, methods=["GET"]),
    Route("/api/admin/messages/{id}/handle", handle_message, methods=["POST"]),
]
