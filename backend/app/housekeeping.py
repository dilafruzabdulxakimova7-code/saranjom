"""Davriy tozalash: vaqti o'tib ketgan, hech kim qabul qilmagan buyurtmalar avtomatik bekor qilinadi."""
import logging
import threading

from . import sandbox
from .config import settings
from .db import get_db
from .utils import add_event, fmt_dt, notify, now_local

log = logging.getLogger("saranjom.housekeeping")
_stop = threading.Event()


def expire_stale() -> int:
    """Boshlanish vaqti o'tgan 'pending' buyurtmalarni bekor qiladi; sinov karta bilan to'langan bo'lsa — to'liq qaytarish."""
    n = 0
    with get_db(immediate=True) as db:
        for b in db.execute("SELECT id, customer_id, payment_status, payment_method, price_total FROM bookings WHERE status = 'pending' AND scheduled_at < ?",
                            (fmt_dt(now_local()),)).fetchall():
            db.execute("UPDATE bookings SET status = 'cancelled', cancelled_by = 'system', cancel_reason = 'expired', updated_at = datetime('now') WHERE id = ?", (b["id"],))
            if b["payment_status"] == "paid" and b["payment_method"] == "test_card":
                db.execute("INSERT INTO payments (booking_id, provider, amount, status) VALUES (?, 'test_card', ?, 'refunded')", (b["id"], b["price_total"]))
                db.execute("UPDATE bookings SET payment_status = 'refunded' WHERE id = ?", (b["id"],))
            add_event(db, b["id"], "expired")
            notify(db, b["customer_id"], "booking_expired", f"/#/customer/bookings/{b['id']}", number=b["id"])
            n += 1
        db.execute("DELETE FROM booking_locations WHERE updated_at < datetime('now', '-1 day')")      # joylashuv uzoq saqlanmaydi
    return n


def _loop():
    while not _stop.wait(300):
        try:
            n = expire_stale()
            if n:
                log.info("Muddati o'tgan %d ta buyurtma bekor qilindi", n)
            if settings.DEMO_SANDBOX:
                sandbox.maintain()
        except Exception:  # noqa: BLE001
            log.exception("Housekeeping xatosi")


def start() -> None:
    threading.Thread(target=_loop, name="housekeeping", daemon=True).start()


def stop() -> None:
    _stop.set()
