"""Tozalash jarayoni: tozalash ro'yxatini belgilash va oldin/keyin suratlari (faqat buyurtma ishtirokchilari va administrator)."""
import logging

from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import Response
from starlette.routing import Route

from .. import checklists, documents
from ..db import get_db, one
from ..i18n import tr
from ..schemas import TaskIn
from ..security import require, upload_limiter
from ..utils import ok, parse_body, path_int
from .bookings import get_visible

log = logging.getLogger("saranjom")

PHOTO_KINDS = ("before", "after")
PHOTO_MIMES = ("image/jpeg", "image/png", "image/webp")
MAX_PER_KIND = 6
OPEN = ("accepted", "in_progress")


@require("cleaner")
async def set_task(request: Request):
    user = request.state.user
    data = await parse_body(request, TaskIn)
    key = request.path_params["key"]
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        if b["cleaner_id"] != user["id"]:
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        if b["status"] != "in_progress":
            raise HTTPException(409, tr("Ro'yxatni faqat ish boshlangandan keyin belgilash mumkin"))
        cur = db.execute("UPDATE booking_tasks SET done_at = CASE WHEN ? THEN datetime('now') END WHERE booking_id = ? AND task_key = ?", (int(data.done), b["id"], key))
        if cur.rowcount != 1:
            raise HTTPException(404, tr("Topilmadi"))
        tasks = checklists.tasks_for(db, b["id"])
    return ok({"tasks": tasks, "progress": checklists.progress(tasks)})


def _photo_dict(row) -> dict:
    return {"id": row["id"], "kind": row["kind"], "created_at": row["created_at"]}


@require("cleaner")
async def upload_photo(request: Request):
    user = request.state.user
    kind = request.query_params.get("kind")
    if kind not in PHOTO_KINDS:
        raise HTTPException(422, tr("Qiymat noto'g'ri"))
    if not upload_limiter.hit(f"u{user['id']}"):
        raise HTTPException(429, tr("Juda ko'p yuklash. Keyinroq qayta urinib ko'ring"))
    bid = path_int(request)

    def check(db) -> None:
        b = get_visible(db, bid, user)
        if b["cleaner_id"] != user["id"]:
            raise HTTPException(404, tr("Buyurtma topilmadi"))
        if b["status"] not in OPEN:
            raise HTTPException(409, tr("Surat faqat qabul qilingan yoki bajarilayotgan ishga yuklanadi"))
        if db.execute("SELECT COUNT(*) FROM booking_photos WHERE booking_id = ? AND kind = ?", (bid, kind)).fetchone()[0] >= MAX_PER_KIND:
            raise HTTPException(409, tr("Bir turda ko'pi bilan {n} ta surat bo'lishi mumkin", n=MAX_PER_KIND))

    with get_db() as db:
        check(db)
    data = await request.body()      # hajm SecurityMiddleware'da cheklangan
    mime = documents.sniff(data)
    if mime not in PHOTO_MIMES:
        raise HTTPException(415, tr("Faqat JPG, PNG yoki WEBP surat yuklash mumkin"))
    try:
        name = await run_in_threadpool(documents.save, user["id"], data, mime)
    except Exception as e:  # noqa: BLE001
        log.warning("Suratni saqlab bo'lmadi: %s", type(e).__name__)
        raise HTTPException(503, tr("Faylni saqlab bo'lmadi. Birozdan keyin qayta urinib ko'ring"))
    try:
        with get_db(immediate=True) as db:
            check(db)                # yuklash paytida holat o'zgargan yoki joy tugagan bo'lishi mumkin
            cur = db.execute("INSERT INTO booking_photos (booking_id, kind, filename, mime, size, uploader_id) VALUES (?, ?, ?, ?, ?, ?)", (bid, kind, name, mime, len(data), user["id"]))
            row = one(db.execute("SELECT id, kind, created_at FROM booking_photos WHERE id = ?", (cur.lastrowid,)))
    except BaseException:
        await run_in_threadpool(documents.erase, [name])
        raise
    return ok({"item": _photo_dict(row)}, 201)


@require("cleaner")
async def delete_photo(request: Request):
    user = request.state.user
    with get_db(immediate=True) as db:
        b = get_visible(db, path_int(request), user)
        pid = int(request.path_params["pid"])
        row = one(db.execute("SELECT filename FROM booking_photos WHERE id = ? AND booking_id = ? AND uploader_id = ?", (pid, b["id"], user["id"])))
        if not row or b["status"] not in OPEN:
            raise HTTPException(404, tr("Surat topilmadi"))
        db.execute("DELETE FROM booking_photos WHERE id = ?", (pid,))
    await run_in_threadpool(documents.erase, [row["filename"]])
    return ok()


@require()
async def view_photo(request: Request):
    user = request.state.user
    with get_db() as db:
        row = one(db.execute("SELECT p.filename, p.mime, b.customer_id, b.cleaner_id FROM booking_photos p JOIN bookings b ON b.id = p.booking_id WHERE p.id = ?", (path_int(request),)))
    if not row or (user["role"] != "admin" and user["id"] not in (row["customer_id"], row["cleaner_id"])):
        raise HTTPException(404, tr("Surat topilmadi"))
    data = await run_in_threadpool(documents.load, row["filename"])
    if data is None:
        raise HTTPException(404, tr("Surat topilmadi"))
    return Response(data, media_type=row["mime"], headers={"cache-control": "private, no-store", "content-disposition": "inline"})


routes = [
    Route("/api/bookings/{id}/tasks/{key}", set_task, methods=["POST"]),
    Route("/api/bookings/{id}/photos", upload_photo, methods=["POST"]),
    Route("/api/bookings/{id}/photos/{pid}", delete_photo, methods=["DELETE"]),
    Route("/api/booking-photos/{id}", view_photo, methods=["GET"]),
]
