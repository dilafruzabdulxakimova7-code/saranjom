"""Demo qum maydoni.

Hamma biladigan demo parol bilan kirgan odam (domla, mehmon) productionda ham HAQIQIY ma'lumotni ko'rmasligi va buzmasligi kerak.
Shuning uchun demo hisoblar asosiy bazada emas, alohida demo bazada (`settings.DEMO_DB_PATH`) yashaydi:

* demo parol bilan kirilganda sessiya shu bazada ochiladi va tokenga `dm` belgisi qo'yiladi (imzolangan, soxtalashtirib bo'lmaydi);
* `SecurityMiddleware` har so'rovda shu belgini ko'rib, so'rov davomida `db.connect()` demo bazaga ulanishini ta'minlaydi;
* hech kim ishlamayotgan paytda baza vaqti-vaqti bilan toza nusxaga qaytariladi (tasodifan buzilgan demo o'zi tuzaladi);
* demo bazadan email yuborilmaydi, fayllar bulutga yuklanmaydi, test to'lov kartasi ishlaydi.
"""
import logging
import sqlite3
import threading
import time
from contextlib import contextmanager
from contextvars import ContextVar
from pathlib import Path

from .config import settings

log = logging.getLogger("saranjom.sandbox")

_active: ContextVar[bool] = ContextVar("sj_sandbox", default=False)
_build_path: ContextVar[Path | None] = ContextVar("sj_sandbox_build", default=None)
_lock = threading.Lock()
IDLE_SEC = 600                      # shuncha vaqt hech kim demo bilan ishlamasa, tozalash mumkin
_last_used = time.monotonic()
_built_at = 0.0


def active() -> bool:
    return _active.get()


@contextmanager
def enter():
    """Shu blok ichidagi barcha baza amallari demo bazada bajariladi."""
    token = _active.set(True)
    try:
        yield
    finally:
        _active.reset(token)


def db_path() -> Path:
    if not _active.get():
        return settings.DB_PATH
    return _build_path.get() or settings.DEMO_DB_PATH


def upload_dir() -> Path:
    return settings.DEMO_UPLOAD_DIR if _active.get() else settings.UPLOAD_DIR


def payment_test_mode() -> bool:
    """Test karta: lokalda sozlama bo'yicha, productionda faqat demo bazada."""
    return settings.PAYMENT_TEST_MODE or _active.get()


def demo_tools() -> bool:
    """"Demo yurish" kabi soxta ma'lumot yaratadigan vositalar: lokalda va productionda faqat demo bazada."""
    return settings.DEMO_MODE and (settings.ENV != "production" or _active.get())


def touch() -> None:
    global _last_used
    _last_used = time.monotonic()


def rebuild() -> None:
    """Demo bazani noldan quradi (seed) va eskisining o'rniga qo'yadi. Faqat hech kim ishlamayotgan paytda chaqiriladi
    (ishga tushganda yoki `maintain` orqali)."""
    global _built_at
    from scripts import seed
    path = settings.DEMO_DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    settings.DEMO_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".building")
    with _lock:
        for ext in ("", "-wal", "-shm"):
            Path(str(tmp) + ext).unlink(missing_ok=True)
        t_active, t_path = _active.set(True), _build_path.set(tmp)
        try:
            seed.seed(password=settings_demo_password())
        finally:
            _build_path.reset(t_path)
            _active.reset(t_active)
        con = sqlite3.connect(tmp)
        try:
            con.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            con.execute("PRAGMA journal_mode = DELETE")
        finally:
            con.close()
        for ext in ("-wal", "-shm"):
            Path(str(tmp) + ext).unlink(missing_ok=True)
            Path(str(path) + ext).unlink(missing_ok=True)
        tmp.replace(path)
        _built_at = time.monotonic()
        touch()
    log.info("Demo baza yangitdan tayyorlandi: %s", path)


def settings_demo_password() -> str:
    from .config import PUBLISHED_DEMO_PASSWORD
    return PUBLISHED_DEMO_PASSWORD


def maintain() -> None:
    """Har bir necha daqiqada: kechikkan buyurtmalarni yopadi; uzoq vaqt o'tgan va hech kim ishlamayotgan bo'lsa — toza nusxaga qaytaradi."""
    from . import housekeeping
    now = time.monotonic()
    if now - _last_used > IDLE_SEC and now - _built_at > settings.DEMO_RESET_HOURS * 3600:
        rebuild()
        return
    with enter():
        housekeeping.expire_stale()
