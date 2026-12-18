"""Tozalash ro'yxati: xizmat turiga qarab tayyor bandlar + buyurtmadagi har bir qo'shimcha xizmat uchun bitta band.
Bandlar kaliti saqlanadi, matni brauzerda tilga qarab tarjima qilinadi (qo'shimcha xizmat nomi katalogdan olinadi)."""
import json

DEFAULT = ["dust", "floors", "kitchen", "bathroom", "trash"]
TEMPLATES = {
    "standard": DEFAULT,
    "deep": ["dust", "corners", "behind_furniture", "floors", "kitchen_grease", "bathroom_limescale", "trash"],
    "after-renovation": ["construction_dust", "paint_cement", "floors", "windows", "kitchen", "bathroom", "trash"],
    "move-in-out": ["cabinets_inside", "floors", "kitchen", "bathroom", "windows", "trash"],
    "office": ["desks", "floors", "common_areas", "toilets", "trash"],
}


def keys_for(service_slug: str, extra_slugs: list[str]) -> list[str]:
    return [*TEMPLATES.get(service_slug, DEFAULT), *[f"extra:{s}" for s in extra_slugs]]


def create_for(db, booking_id: int, service_slug: str, extra_slugs: list[str], done: bool = False) -> None:
    for i, key in enumerate(keys_for(service_slug, extra_slugs)):
        db.execute("INSERT OR IGNORE INTO booking_tasks (booking_id, task_key, sort, done_at) VALUES (?, ?, ?, CASE WHEN ? THEN datetime('now') END)", (booking_id, key, i, int(done)))


def tasks_for(db, booking_id: int) -> list[dict]:
    return [{"key": r["task_key"], "done": r["done_at"] is not None} for r in db.execute("SELECT task_key, done_at FROM booking_tasks WHERE booking_id = ? ORDER BY sort, id", (booking_id,))]


def progress(tasks: list[dict]) -> dict:
    return {"done": sum(t["done"] for t in tasks), "total": len(tasks)}


def backfill(con) -> None:
    """Ro'yxat joriy etilguncha yaratilgan buyurtmalarga ham ro'yxat beriladi (bekor qilinganlarga yo'q)."""
    for b in con.execute("SELECT b.id, b.status, b.extras, s.slug FROM bookings b JOIN services s ON s.id = b.service_id "
                         "WHERE b.status <> 'cancelled' AND NOT EXISTS (SELECT 1 FROM booking_tasks t WHERE t.booking_id = b.id)").fetchall():
        try:
            extras = [e["slug"] for e in json.loads(b["extras"] or "[]")]
        except (ValueError, KeyError, TypeError):
            extras = []
        create_for(con, b["id"], b["slug"], extras, done=b["status"] == "completed")
