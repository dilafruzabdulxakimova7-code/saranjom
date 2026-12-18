"""Doimiy saqlash: Supabase Storage (bepul). Render bepul diski har uyg'onishda tozalanadi.

* server yonayotganda: bazaning oxirgi nusxasi Storage'dan tiklanadi;
* ishlab turganda: har BACKUP_EVERY_SEC soniyada baza o'zgargan bo'lsa SQLite'ning izchil nusxasi (backup API) yuklanadi;
* to'xtayotganda: oxirgi marta nusxa olinadi.
Kalit (service_role) faqat serverda turadi — brauzerga hech qachon berilmaydi. Bucket "private" yaratiladi.
"""
import json
import logging
import sqlite3
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from .config import settings

log = logging.getLogger("saranjom.persist")
_lock = threading.Lock()
_state = {"sig": None, "last_ok": None, "last_error": None, "uploads": 0, "ready": False}     # ready: tiklash muvaffaqiyatli
_stop = threading.Event()
RETRY_DELAYS = (2, 5)      # tiklash muvaffaqiyatsiz bo'lsa qayta urinishlar orasidagi soniyalar


def enabled() -> bool:
    return bool(settings.SUPABASE_URL and settings.SUPABASE_SERVICE_KEY)


def supabase_headers(extra: dict | None = None) -> dict:
    key = settings.SUPABASE_SERVICE_KEY
    headers = {"apikey": key}
    if key.startswith("eyJ"):      # eski JWT kalit; yangi "sb_secret_..." faqat apikey sarlavhasida yuboriladi
        headers["Authorization"] = f"Bearer {key}"
    headers.update(extra or {})
    return headers


def _req(method: str, path: str, data: bytes | None = None, ctype: str = "application/json", extra: dict | None = None, timeout: int = 60) -> bytes:
    headers = supabase_headers(extra)
    if data is not None:
        headers["Content-Type"] = ctype
    req = urllib.request.Request(f"{settings.SUPABASE_URL}/storage/v1/{path}", data=data, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def _bucket() -> str:
    return urllib.parse.quote(settings.SUPABASE_BUCKET)


def ensure_bucket() -> None:
    try:
        _req("GET", f"bucket/{_bucket()}")
    except urllib.error.HTTPError as e:
        if e.code not in (400, 404):
            raise
        _req("POST", "bucket", json.dumps({"id": settings.SUPABASE_BUCKET, "name": settings.SUPABASE_BUCKET, "public": False}).encode())
        log.info("Supabase bucket yaratildi: %s", settings.SUPABASE_BUCKET)


def upload(key: str, content: bytes, ctype: str = "application/octet-stream") -> None:
    _req("POST", f"object/{_bucket()}/{urllib.parse.quote(key)}", content, ctype, {"x-upsert": "true"}, timeout=120)


def remove(key: str) -> None:
    try:
        _req("DELETE", f"object/{_bucket()}/{urllib.parse.quote(key)}")
    except urllib.error.HTTPError as e:
        if not _is_missing(e):
            raise


def _is_missing(e: urllib.error.HTTPError) -> bool:
    """Obyekt yo'qmi? Supabase buni 404 yoki ichida "not_found" bo'lgan 400 bilan bildiradi; boshqa 400 — xato."""
    if e.code == 404:
        return True
    if e.code != 400:
        return False
    try:
        body = json.loads(e.read() or b"{}")
    except ValueError:
        return False
    return str(body.get("statusCode")) == "404" or body.get("error") == "not_found"


def download(key: str) -> bytes | None:
    try:
        return _req("GET", f"object/{_bucket()}/{urllib.parse.quote(key)}", timeout=120)
    except urllib.error.HTTPError as e:
        if _is_missing(e):
            return None
        raise


def _restore_once() -> None:
    ensure_bucket()
    data = download("db/app.db")
    if data is None:
        log.info("Supabase'da baza nusxasi yo'q — yangi baza bilan boshlanadi")
        return
    if not data.startswith(b"SQLite format 3\x00"):
        raise ValueError("yuklab olingan fayl SQLite bazasi emas")
    tmp = settings.DB_PATH.with_suffix(".restore")
    tmp.write_bytes(data)
    for ext in ("", "-wal", "-shm"):
        Path(str(settings.DB_PATH) + ext).unlink(missing_ok=True)
    tmp.replace(settings.DB_PATH)
    log.info("Baza Supabase'dan tiklandi (%d KB)", len(data) // 1024)


def restore() -> None:
    """Server yonishida: bazani tiklash (bazaga hali hech kim ulanmagan payt).

    Tiklab bo'lmasa server ISHGA TUSHMAYDI: aks holda bo'sh baza yagona zaxira ustiga yozilib ketardi.
    Render bunday holda qayta ishga tushiradi (yangi deploy'da eski nusxa ishlab turaveradi)."""
    if not enabled():
        return
    for delay in (0, *RETRY_DELAYS):
        time.sleep(delay)
        try:
            _restore_once()
        except Exception as e:  # noqa: BLE001
            _state["last_error"] = type(e).__name__
            log.warning("Supabase'dan tiklashda xato: %s", type(e).__name__)
            continue
        _state.update(sig=_db_signature(), last_ok=time.time(), last_error=None, ready=True)
        return
    raise RuntimeError("Supabase'dan bazani tiklab bo'lmadi: zaxira saqlanishi uchun server ishga tushirilmadi. "
                       "SUPABASE_URL, SUPABASE_SERVICE_KEY va bucket nomini tekshiring.")


def _db_signature():
    sig = []
    for ext in ("", "-wal"):
        p = Path(str(settings.DB_PATH) + ext)
        if p.exists():
            st = p.stat()
            sig.append((st.st_size, st.st_mtime_ns))
    return tuple(sig)


def backup_now(force: bool = False) -> bool:
    if not enabled() or not _state["ready"]:
        return False
    with _lock:
        try:
            sig = _db_signature()
            if force or sig != _state["sig"]:
                snap = settings.DATA_DIR / "snapshot.db"
                src = sqlite3.connect(settings.DB_PATH, timeout=10)
                dst = sqlite3.connect(snap)
                try:
                    src.backup(dst)
                finally:
                    dst.close()
                    src.close()
                upload("db/app.db", snap.read_bytes())
                snap.unlink(missing_ok=True)
                _state["sig"] = sig
                _state["uploads"] += 1
            _state["last_ok"], _state["last_error"] = time.time(), None
            return True
        except Exception as e:  # noqa: BLE001
            _state["last_error"] = str(e)
            log.warning("Supabase'ga nusxa olishda xato: %s", e)
            return False


def _loop():
    while not _stop.wait(settings.BACKUP_EVERY_SEC):
        backup_now()


def start() -> None:
    if enabled():
        threading.Thread(target=_loop, name="supabase-backup", daemon=True).start()
        log.info("Supabase doimiy saqlash yoqilgan (har %d soniyada)", settings.BACKUP_EVERY_SEC)


def stop() -> None:
    _stop.set()
    backup_now()


def status() -> dict:
    return {"enabled": enabled(), "last_ok": _state["last_ok"], "last_error": _state["last_error"], "uploads": _state["uploads"]}
