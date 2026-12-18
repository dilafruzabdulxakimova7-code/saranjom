"""Tozalovchi/arizachi hujjatlari: yuklash, o'chirish, ko'rish (faqat egasi va administrator)."""
import logging

from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import Response
from starlette.routing import Route

from .. import documents
from ..db import get_db, one, rows
from ..i18n import tr
from ..security import require, upload_limiter
from ..utils import audit, ok, path_int

log = logging.getLogger("saranjom")


def _kind(request: Request) -> str:
    kind = request.path_params["kind"]
    if kind not in documents.KINDS:
        raise HTTPException(404, tr("Hujjat topilmadi"))
    return kind


@require("cleaner")
async def list_documents(request: Request):
    with get_db() as db:
        items = rows(db.execute("SELECT id, kind, mime, size, created_at FROM cleaner_documents WHERE user_id = ? ORDER BY id", (request.state.user["id"],)))
    return ok({"items": items})


@require("cleaner")
async def upload_document(request: Request):
    user = request.state.user
    kind = _kind(request)
    if not upload_limiter.hit(f"u{user['id']}"):
        raise HTTPException(429, tr("Juda ko'p yuklash. Keyinroq qayta urinib ko'ring"))
    data = await request.body()      # hajm SecurityMiddleware'da cheklangan
    mime = documents.sniff(data)
    if not mime:
        raise HTTPException(415, tr("Faqat JPG, PNG, WEBP yoki PDF fayl yuklash mumkin"))
    try:
        name = await run_in_threadpool(documents.save, user["id"], data, mime)
    except Exception as e:  # noqa: BLE001
        log.warning("Hujjatni saqlab bo'lmadi: %s", type(e).__name__)
        raise HTTPException(503, tr("Faylni saqlab bo'lmadi. Birozdan keyin qayta urinib ko'ring"))
    with get_db(immediate=True) as db:
        old = [r["filename"] for r in db.execute("SELECT filename FROM cleaner_documents WHERE user_id = ? AND kind = ?", (user["id"], kind)).fetchall()]
        db.execute("DELETE FROM cleaner_documents WHERE user_id = ? AND kind = ?", (user["id"], kind))
        cur = db.execute("INSERT INTO cleaner_documents (user_id, kind, filename, mime, size) VALUES (?, ?, ?, ?, ?)", (user["id"], kind, name, mime, len(data)))
        audit(db, request, "document_uploaded", "user", user["id"], kind=kind)
    await run_in_threadpool(documents.erase, old)
    return ok({"item": {"id": cur.lastrowid, "kind": kind, "mime": mime, "size": len(data)}})


@require("cleaner")
async def delete_document(request: Request):
    user = request.state.user
    kind = _kind(request)
    with get_db(immediate=True) as db:
        row = one(db.execute("SELECT filename FROM cleaner_documents WHERE user_id = ? AND kind = ?", (user["id"], kind)))
        if not row:
            raise HTTPException(404, tr("Hujjat topilmadi"))
        db.execute("DELETE FROM cleaner_documents WHERE user_id = ? AND kind = ?", (user["id"], kind))
        audit(db, request, "document_deleted", "user", user["id"], kind=kind)
    await run_in_threadpool(documents.erase, [row["filename"]])
    return ok()


@require()
async def view_document(request: Request):
    user = request.state.user
    with get_db() as db:
        row = one(db.execute("SELECT user_id, kind, filename, mime FROM cleaner_documents WHERE id = ?", (path_int(request),)))
        # Boshqalarga "bor-yo'qligi" ham aytilmaydi
        if not row or (user["role"] != "admin" and row["user_id"] != user["id"]):
            raise HTTPException(404, tr("Hujjat topilmadi"))
    try:
        data = await run_in_threadpool(documents.load, row["filename"])
    except Exception as e:  # noqa: BLE001
        log.warning("Hujjatni o'qib bo'lmadi: %s", type(e).__name__)
        data = None
    if data is None:
        raise HTTPException(404, tr("Hujjat topilmadi"))
    if user["id"] != row["user_id"]:
        with get_db() as db:
            audit(db, request, "document_viewed", "user", row["user_id"], kind=row["kind"])
    filename = f"{row['kind']}.{documents.EXTENSIONS[row['mime']]}"
    return Response(data, media_type=row["mime"], headers={"content-disposition": f'inline; filename="{filename}"'})


routes = [
    Route("/api/cleaner/documents", list_documents, methods=["GET"]),
    Route("/api/cleaner/documents/{kind}", upload_document, methods=["PUT"]),
    Route("/api/cleaner/documents/{kind}", delete_document, methods=["DELETE"]),
    Route("/api/documents/{id}", view_document, methods=["GET"]),
]
