"""Admin tahlili: barcha raqamlar bazadagi buyurtmalardan hisoblanadi. Davr — ishning rejalashtirilgan sanasi bo'yicha."""
from datetime import date, datetime, timedelta

from .db import rows
from .levels import level_for

PERIODS = (7, 30, 90)


def _span(db, start: str, end: str) -> dict:
    """Bir davr uchun asosiy ko'rsatkichlar."""
    where = "substr(scheduled_at, 1, 10) BETWEEN ? AND ?"
    r = db.execute(f"""SELECT COUNT(*) AS jobs, COALESCE(SUM(status = 'completed'), 0) AS completed, COALESCE(SUM(status = 'cancelled'), 0) AS cancelled,
                       COALESCE(SUM(CASE WHEN status = 'completed' THEN price_total END), 0) AS revenue,
                       COALESCE(SUM(CASE WHEN status = 'completed' THEN commission END), 0) AS commission FROM bookings WHERE {where}""", (start, end)).fetchone()
    rating = db.execute(f"SELECT AVG(r.rating) FROM reviews r JOIN bookings b ON b.id = r.booking_id WHERE r.is_hidden = 0 AND substr(b.scheduled_at, 1, 10) BETWEEN ? AND ?", (start, end)).fetchone()[0]
    users = lambda role: db.execute("SELECT COUNT(*) FROM users WHERE role = ? AND deleted_at IS NULL AND substr(created_at, 1, 10) BETWEEN ? AND ?", (role, start, end)).fetchone()[0]  # noqa: E731
    return {"jobs": r["jobs"], "completed": r["completed"], "revenue": r["revenue"], "commission": r["commission"],
            "avg_order": round(r["revenue"] / r["completed"]) if r["completed"] else 0,
            "cancel_rate": round(r["cancelled"] * 100 / r["jobs"], 1) if r["jobs"] else 0.0,
            "rating": round(rating, 1) if rating else None, "customers": users("customer"), "cleaners": users("cleaner")}


def build(db, days: int, today: date) -> dict:
    if days not in PERIODS:
        raise ValueError("days")
    start_d = today - timedelta(days=days - 1)
    start, end = start_d.isoformat(), today.isoformat()
    prev_start, prev_end = (start_d - timedelta(days=days)).isoformat(), (start_d - timedelta(days=1)).isoformat()
    now_k, prev_k = _span(db, start, end), _span(db, prev_start, prev_end)
    kpis = {k: {"value": now_k[k], "prev": prev_k[k]} for k in now_k}

    per_day = {r["d"]: r for r in db.execute("""SELECT substr(scheduled_at, 1, 10) AS d, COUNT(*) AS jobs, COALESCE(SUM(CASE WHEN status = 'completed' THEN price_total END), 0) AS revenue
                                                FROM bookings WHERE substr(scheduled_at, 1, 10) BETWEEN ? AND ? GROUP BY d""", (start, end))}
    trend = []
    for i in range(days):
        d = (start_d + timedelta(days=i)).isoformat()
        r = per_day.get(d)
        trend.append({"day": d, "jobs": r["jobs"] if r else 0, "revenue": r["revenue"] if r else 0})

    slots = [(datetime.strptime(r["scheduled_at"], "%Y-%m-%d %H:%M")) for r in db.execute(
        "SELECT scheduled_at FROM bookings WHERE status <> 'cancelled' AND substr(scheduled_at, 1, 10) BETWEEN ? AND ?", (start, end))]
    hours = sorted(set(range(8, 20)) | {s.hour for s in slots})
    cells = [[0] * len(hours) for _ in range(7)]
    for s in slots:
        cells[s.weekday()][hours.index(s.hour)] += 1
    heatmap = {"hours": hours, "cells": cells, "max": max((max(row) for row in cells), default=0)}

    f = db.execute("""SELECT COUNT(*) AS jobs, COALESCE(SUM(cleaner_id IS NOT NULL), 0) AS staffed, COALESCE(SUM(status = 'completed'), 0) AS completed,
                      COALESCE(SUM(EXISTS (SELECT 1 FROM reviews r WHERE r.booking_id = bookings.id)), 0) AS reviewed
                      FROM bookings WHERE substr(scheduled_at, 1, 10) BETWEEN ? AND ?""", (start, end)).fetchone()
    funnel = {"jobs": f["jobs"], "staffed": f["staffed"], "completed": f["completed"], "reviewed": f["reviewed"]}

    top = []
    for r in db.execute("""SELECT u.id, u.full_name, COUNT(*) AS completed, COALESCE(SUM(b.cleaner_payout), 0) AS earned FROM bookings b JOIN users u ON u.id = b.cleaner_id
                           WHERE b.status = 'completed' AND substr(b.scheduled_at, 1, 10) BETWEEN ? AND ? GROUP BY u.id ORDER BY completed DESC, earned DESC, u.id LIMIT 5""", (start, end)).fetchall():
        rt = db.execute("SELECT AVG(rating), COUNT(*) FROM reviews WHERE cleaner_id = ? AND is_hidden = 0", (r["id"],)).fetchone()
        total = db.execute("SELECT COUNT(*) FROM bookings WHERE cleaner_id = ? AND status = 'completed'", (r["id"],)).fetchone()[0]
        rating = round(rt[0], 1) if rt[0] else None
        top.append({"id": r["id"], "name": r["full_name"], "completed": r["completed"], "earned": r["earned"], "rating": rating, "reviews": rt[1], "level": level_for(total, rating, rt[1])})

    def grouped(col: str, ref: str) -> list[dict]:
        return rows(db.execute(f"""SELECT {col}_name_uz AS name_uz, {col}_name_ru AS name_ru, MAX({col}_name_en) AS name_en, COUNT(*) AS count, COALESCE(SUM(price_total), 0) AS total
                                   FROM bookings WHERE status <> 'cancelled' AND substr(scheduled_at, 1, 10) BETWEEN ? AND ? GROUP BY {ref} ORDER BY count DESC, total DESC LIMIT 6""", (start, end)))

    accept = db.execute("""SELECT AVG((julianday(a.at) - julianday(c.at)) * 1440) FROM bookings b
                           JOIN (SELECT booking_id, MIN(created_at) AS at FROM booking_events WHERE type = 'created' GROUP BY booking_id) c ON c.booking_id = b.id
                           JOIN (SELECT booking_id, MIN(created_at) AS at FROM booking_events WHERE type = 'accepted' GROUP BY booking_id) a ON a.booking_id = b.id
                           WHERE substr(b.scheduled_at, 1, 10) BETWEEN ? AND ?""", (start, end)).fetchone()[0]

    buyers = [r[0] for r in db.execute("SELECT DISTINCT customer_id FROM bookings WHERE status <> 'cancelled' AND substr(scheduled_at, 1, 10) BETWEEN ? AND ?", (start, end))]
    repeat = None
    if buyers:
        marks = ",".join("?" * len(buyers))
        again = db.execute(f"SELECT COUNT(*) FROM (SELECT customer_id FROM bookings WHERE status = 'completed' AND customer_id IN ({marks}) GROUP BY customer_id HAVING COUNT(*) >= 2)", buyers).fetchone()[0]
        repeat = round(again * 100 / len(buyers), 1)

    return {"period": {"days": days, "start": start, "end": end}, "kpis": kpis, "trend": trend, "heatmap": heatmap, "funnel": funnel, "top_cleaners": top,
            "by_service": grouped("service", "service_id"), "by_area": grouped("area", "area_id"),
            "avg_accept_minutes": round(accept) if accept is not None else None, "repeat_rate": repeat}


KINDS = ("jobs", "completed", "cancelled", "staffed", "reviewed", "slot", "day")


def jobs(db, days: int, today: date, kind: str = "jobs", weekday: int | None = None, hour: int | None = None, date: str | None = None, limit: int = 100) -> list[dict]:
    """Ko'rsatkich, diagramma ustuni yoki talab xaritasi katagi ortidagi buyurtmalar ro'yxati (hisoblangan raqam bilan bir xil shartlar)."""
    if days not in PERIODS or kind not in KINDS:
        raise ValueError("kind")
    start, end = (today - timedelta(days=days - 1)).isoformat(), today.isoformat()
    where, params = ["substr(b.scheduled_at, 1, 10) BETWEEN ? AND ?"], [start, end]
    if kind == "completed":
        where.append("b.status = 'completed'")
    elif kind == "cancelled":
        where.append("b.status = 'cancelled'")
    elif kind == "staffed":
        where.append("b.cleaner_id IS NOT NULL")
    elif kind == "reviewed":
        where.append("EXISTS (SELECT 1 FROM reviews r WHERE r.booking_id = b.id)")
    elif kind == "slot":
        if weekday is None or hour is None or not (0 <= weekday <= 6 and 0 <= hour <= 23):
            raise ValueError("slot")
        where += ["b.status <> 'cancelled'", "CAST(strftime('%w', substr(b.scheduled_at, 1, 10)) AS INTEGER) = ?", "CAST(substr(b.scheduled_at, 12, 2) AS INTEGER) = ?"]
        params += [(weekday + 1) % 7, hour]
    elif kind == "day":
        try:
            datetime.strptime(date or "", "%Y-%m-%d")
        except ValueError:
            raise ValueError("date")
        where[0] = "substr(b.scheduled_at, 1, 10) = ?"
        params = [date]
    return rows(db.execute(f"""SELECT b.id, b.status, b.scheduled_at, b.service_name_uz, b.service_name_ru, b.service_name_en, b.area_name_uz, b.area_name_ru, b.area_name_en,
        cu.full_name AS customer, cl.full_name AS cleaner, b.price_total FROM bookings b JOIN users cu ON cu.id = b.customer_id LEFT JOIN users cl ON cl.id = b.cleaner_id
        WHERE {' AND '.join(where)} ORDER BY b.scheduled_at DESC, b.id DESC LIMIT ?""", (*params, limit)))
