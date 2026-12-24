"""Ma'lumotlar bazasi: SQLite (WAL rejimi, tashqi kalitlar yoqilgan).

Pul summalari INTEGER (butun so'm), foizlar basis points (20% = 2000) — floating-point ishlatilmaydi.
Vaqt: Toshkent vaqti (UTC+5, yozgi vaqt yo'q), 'YYYY-MM-DD HH:MM' ko'rinishida matn sifatida saqlanadi.
"""
import json
import sqlite3
from contextlib import contextmanager
from typing import Iterator

from .config import settings
from . import checklists, geo, sandbox

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name      TEXT    NOT NULL,
    email          TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    phone          TEXT,
    phone_norm     TEXT,
    password_hash  TEXT    NOT NULL,
    role           TEXT    NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'cleaner', 'admin')),
    lang           TEXT    NOT NULL DEFAULT 'uz' CHECK (lang IN ('uz', 'ru', 'en')),
    is_active      INTEGER NOT NULL DEFAULT 1,
    block_reason   TEXT,
    email_verified INTEGER NOT NULL DEFAULT 0,
    is_demo        INTEGER NOT NULL DEFAULT 0,
    created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
    deleted_at     TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_phone ON users(phone_norm) WHERE phone_norm IS NOT NULL AND deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sessions (
    id         TEXT    PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ip         TEXT,
    user_agent TEXT,
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    last_seen  TEXT    NOT NULL DEFAULT (datetime('now')),
    revoked_at TEXT,
    expires_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS passkeys (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    credential_id TEXT    NOT NULL UNIQUE,
    public_key    BLOB    NOT NULL,
    sign_count    INTEGER NOT NULL DEFAULT 0,
    name          TEXT    NOT NULL,
    transports    TEXT    NOT NULL DEFAULT '[]',
    backed_up     INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    last_used_at  TEXT
);
CREATE INDEX IF NOT EXISTS ix_passkeys_user ON passkeys(user_id);

CREATE TABLE IF NOT EXISTS webauthn_challenges (
    id         TEXT    PRIMARY KEY,
    purpose    TEXT    NOT NULL CHECK (purpose IN ('register', 'login')),
    user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
    challenge  BLOB    NOT NULL,
    expires_at TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS booking_tasks (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    task_key   TEXT    NOT NULL,
    sort       INTEGER NOT NULL DEFAULT 0,
    done_at    TEXT,
    UNIQUE (booking_id, task_key)
);

CREATE TABLE IF NOT EXISTS booking_photos (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id  INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    kind        TEXT    NOT NULL CHECK (kind IN ('before', 'after')),
    filename    TEXT    NOT NULL,
    mime        TEXT    NOT NULL,
    size        INTEGER NOT NULL,
    uploader_id INTEGER NOT NULL REFERENCES users(id),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_booking_photos_booking ON booking_photos(booking_id);

CREATE TABLE IF NOT EXISTS codes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    purpose    TEXT    NOT NULL,
    target     TEXT    NOT NULL,
    code_hash  TEXT    NOT NULL,
    attempts   INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT    NOT NULL,
    used_at    TEXT,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_codes_target ON codes(purpose, target);

CREATE TABLE IF NOT EXISTS areas (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    slug      TEXT    NOT NULL UNIQUE,
    name_uz   TEXT    NOT NULL,
    name_ru   TEXT    NOT NULL,
    name_en   TEXT    NOT NULL DEFAULT '',
    surcharge INTEGER NOT NULL DEFAULT 0 CHECK (surcharge >= 0),
    is_active INTEGER NOT NULL DEFAULT 1,
    sort      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS services (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    slug                 TEXT    NOT NULL UNIQUE,
    name_uz              TEXT    NOT NULL,
    name_ru              TEXT    NOT NULL,
    name_en   TEXT    NOT NULL DEFAULT '',
    desc_uz              TEXT    NOT NULL DEFAULT '',
    desc_ru              TEXT    NOT NULL DEFAULT '',
    desc_en              TEXT    NOT NULL DEFAULT '',
    icon                 TEXT    NOT NULL DEFAULT 'sparkle',
    base_price           INTEGER NOT NULL CHECK (base_price >= 0),
    price_per_room       INTEGER NOT NULL DEFAULT 0 CHECK (price_per_room >= 0),
    price_per_bathroom   INTEGER NOT NULL DEFAULT 0 CHECK (price_per_bathroom >= 0),
    base_minutes         INTEGER NOT NULL DEFAULT 60 CHECK (base_minutes > 0),
    minutes_per_room     INTEGER NOT NULL DEFAULT 30,
    minutes_per_bathroom INTEGER NOT NULL DEFAULT 30,
    is_active            INTEGER NOT NULL DEFAULT 1,
    sort                 INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS extras (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    slug      TEXT    NOT NULL UNIQUE,
    name_uz   TEXT    NOT NULL,
    name_ru   TEXT    NOT NULL,
    name_en   TEXT    NOT NULL DEFAULT '',
    price     INTEGER NOT NULL CHECK (price >= 0),
    minutes   INTEGER NOT NULL DEFAULT 30,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS addresses (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label      TEXT    NOT NULL,
    area_id    INTEGER NOT NULL REFERENCES areas(id),
    street     TEXT    NOT NULL,
    apartment  TEXT,
    notes      TEXT,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_addresses_user ON addresses(user_id);

CREATE TABLE IF NOT EXISTS cleaner_profiles (
    user_id          INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    bio              TEXT,
    experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years BETWEEN 0 AND 60),
    status           TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reject_reason    TEXT,
    is_available     INTEGER NOT NULL DEFAULT 1,
    show_publicly    INTEGER NOT NULL DEFAULT 0,
    created_at       TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cleaner_documents (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind       TEXT    NOT NULL CHECK (kind IN ('id_card', 'photo', 'reference')),
    filename   TEXT    NOT NULL,
    mime       TEXT    NOT NULL,
    size       INTEGER NOT NULL CHECK (size > 0),
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, kind)
);

CREATE TABLE IF NOT EXISTS cleaner_areas (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    area_id INTEGER NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, area_id)
);

CREATE TABLE IF NOT EXISTS bookings (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id      INTEGER NOT NULL REFERENCES users(id),
    cleaner_id       INTEGER REFERENCES users(id),
    service_id       INTEGER NOT NULL REFERENCES services(id),
    area_id          INTEGER NOT NULL REFERENCES areas(id),
    service_name_uz  TEXT    NOT NULL,
    service_name_ru  TEXT    NOT NULL,
    service_name_en  TEXT    NOT NULL DEFAULT '',
    area_name_uz     TEXT    NOT NULL,
    area_name_ru     TEXT    NOT NULL,
    area_name_en     TEXT    NOT NULL DEFAULT '',
    addr_street      TEXT    NOT NULL,
    addr_apartment   TEXT,
    addr_notes       TEXT,
    rooms            INTEGER NOT NULL CHECK (rooms BETWEEN 1 AND 20),
    bathrooms        INTEGER NOT NULL CHECK (bathrooms BETWEEN 0 AND 10),
    extras           TEXT    NOT NULL DEFAULT '[]',
    scheduled_at     TEXT    NOT NULL,
    ends_at          TEXT    NOT NULL,
    duration_min     INTEGER NOT NULL CHECK (duration_min > 0),
    price_total      INTEGER NOT NULL CHECK (price_total >= 0),
    price_breakdown  TEXT    NOT NULL DEFAULT '[]',
    commission_bps   INTEGER NOT NULL CHECK (commission_bps BETWEEN 0 AND 10000),
    commission       INTEGER NOT NULL CHECK (commission >= 0),
    cleaner_payout   INTEGER NOT NULL CHECK (cleaner_payout >= 0),
    payment_method   TEXT    NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'test_card')),
    payment_status   TEXT    NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
    status           TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'in_progress', 'completed', 'cancelled')),
    note             TEXT,
    cancel_reason    TEXT,
    cancelled_by     TEXT,
    completion_report TEXT,
    confirmed_at     TEXT,
    idempotency_key  TEXT,
    is_demo          INTEGER NOT NULL DEFAULT 0,
    created_at       TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT    NOT NULL DEFAULT (datetime('now')),
    CHECK (commission + cleaner_payout = price_total)
);
CREATE INDEX IF NOT EXISTS ix_bookings_customer ON bookings(customer_id, status);
CREATE INDEX IF NOT EXISTS ix_bookings_cleaner ON bookings(cleaner_id, status, scheduled_at);
CREATE INDEX IF NOT EXISTS ix_bookings_status ON bookings(status, scheduled_at);
CREATE UNIQUE INDEX IF NOT EXISTS ux_bookings_idem ON bookings(customer_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS booking_events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    type       TEXT    NOT NULL,
    note       TEXT,
    actor_id   INTEGER REFERENCES users(id),
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_events_booking ON booking_events(booking_id);

CREATE TABLE IF NOT EXISTS messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    sender_id  INTEGER NOT NULL REFERENCES users(id),
    body       TEXT    NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
    client_id  TEXT,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_messages_booking ON messages(booking_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_messages_client ON messages(sender_id, client_id) WHERE client_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS message_reads (
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_id    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (booking_id, user_id)
);

CREATE TABLE IF NOT EXISTS reviews (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id  INTEGER NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
    customer_id INTEGER NOT NULL REFERENCES users(id),
    cleaner_id  INTEGER NOT NULL REFERENCES users(id),
    rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT,
    is_hidden   INTEGER NOT NULL DEFAULT 0,
    is_featured INTEGER NOT NULL DEFAULT 0,
    publish_ok  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_reviews_cleaner ON reviews(cleaner_id);

CREATE TABLE IF NOT EXISTS complaints (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id  INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    author_id   INTEGER NOT NULL REFERENCES users(id),
    against_id  INTEGER REFERENCES users(id),
    reason      TEXT    NOT NULL,
    status      TEXT    NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'rejected')),
    resolution  TEXT,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_complaints_status ON complaints(status);

CREATE TABLE IF NOT EXISTS payments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    provider   TEXT    NOT NULL,
    amount     INTEGER NOT NULL,
    status     TEXT    NOT NULL CHECK (status IN ('paid', 'refunded', 'failed')),
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_payments_booking ON payments(booking_id);

CREATE TABLE IF NOT EXISTS booking_locations (
    booking_id INTEGER PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
    cleaner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lat        REAL    NOT NULL,
    lng        REAL    NOT NULL,
    accuracy   REAL,
    source     TEXT    NOT NULL DEFAULT 'gps' CHECK (source IN ('gps', 'demo')),
    start_lat  REAL,
    start_lng  REAL,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Platforma va tozalovchi o'rtasida tizimdan TASHQARIDA qilingan o'tkazmalar qaydi.
-- amount > 0: platforma tozalovchiga to'ladi; amount < 0: tozalovchi platformaga komissiya topshirdi.
CREATE TABLE IF NOT EXISTS settlements (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    cleaner_id INTEGER NOT NULL REFERENCES users(id),
    amount     INTEGER NOT NULL CHECK (amount != 0),
    method     TEXT    NOT NULL CHECK (method IN ('bank', 'card', 'cash')),
    note       TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_settlements_cleaner ON settlements(cleaner_id);

CREATE TABLE IF NOT EXISTS agreements (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind        TEXT    NOT NULL CHECK (kind IN ('cleaner_partner')),
    version     INTEGER NOT NULL,
    full_name   TEXT    NOT NULL,
    ip          TEXT,
    accepted_at TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, kind, version)
);

CREATE TABLE IF NOT EXISTS favorites (
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, service_id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type       TEXT    NOT NULL,
    params     TEXT    NOT NULL DEFAULT '{}',
    link       TEXT    NOT NULL DEFAULT '',
    is_read    INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_notif_user ON notifications(user_id, is_read, id);

CREATE TABLE IF NOT EXISTS contact_messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    contact    TEXT NOT NULL,
    message    TEXT NOT NULL,
    is_handled INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action      TEXT NOT NULL,
    target_type TEXT,
    target_id   INTEGER,
    details     TEXT,
    ip          TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_audit_created ON audit_logs(id DESC);
"""

# Boshlang'ich katalog (narxlar — so'mda). Admin panelidan o'zgartiriladi.
AREAS = [
    ("yunusobod", "Yunusobod", "Юнусабад", 0), ("mirzo-ulugbek", "Mirzo Ulug'bek", "Мирзо-Улугбек", 0),
    ("mirobod", "Mirobod", "Мирабад", 0), ("yakkasaroy", "Yakkasaroy", "Яккасарай", 0),
    ("shayxontohur", "Shayxontohur", "Шайхантахур", 0), ("chilonzor", "Chilonzor", "Чиланзар", 0),
    ("olmazor", "Olmazor", "Алмазар", 10000), ("uchtepa", "Uchtepa", "Учтепа", 10000),
    ("yashnobod", "Yashnobod", "Яшнабад", 10000), ("sergeli", "Sergeli", "Сергели", 20000),
    ("yangihayot", "Yangihayot", "Янгихаёт", 25000), ("bektemir", "Bektemir", "Бектемир", 25000),
]
SERVICES = [
    # slug, uz, ru, desc_uz, desc_ru, icon, base, per_room, per_bath, base_min, min_room, min_bath
    ("standard", "Kundalik tozalash", "Поддерживающая уборка",
     "Chang artish, pol yuvish, oshxona va hammom yuzalarini tozalash, axlat chiqarish.",
     "Пыль, полы, поверхности кухни и санузла, вынос мусора.", "sparkle", 100000, 40000, 30000, 60, 30, 30),
    ("deep", "Bosh tozalash", "Генеральная уборка",
     "Burchaklar, plintuslar, mebel orqasi, yog' va ohak dog'larini chuqur tozalash.",
     "Углы, плинтусы, за мебелью, глубокое удаление жира и известкового налёта.", "shine", 220000, 80000, 60000, 120, 60, 45),
    ("after-renovation", "Ta'mirdan keyin", "После ремонта",
     "Qurilish changi, bo'yoq va sement izlarini maxsus vositalar bilan olib tashlash.",
     "Строительная пыль, следы краски и цемента со специальными средствами.", "brush", 350000, 120000, 70000, 180, 75, 45),
    ("move-in-out", "Ko'chish oldidan va keyin", "Перед и после переезда",
     "Bo'sh uyni shkaf ichlari bilan birga to'liq tozalash.",
     "Полная уборка пустой квартиры, включая шкафы внутри.", "box", 250000, 90000, 60000, 150, 60, 45),
    ("office", "Ofis tozalash", "Уборка офиса",
     "Ish stollari, pol, umumiy zonalar va sanitar xonalarni tozalash.",
     "Рабочие столы, полы, общие зоны и санузлы.", "office", 180000, 45000, 40000, 90, 30, 30),
]
EXTRAS = [
    ("oven", "Duxovka ichini tozalash", "Духовка внутри", 40000, 30),
    ("fridge", "Muzlatkich ichini tozalash", "Холодильник внутри", 40000, 30),
    ("windows", "Derazalarni yuvish", "Мытьё окон", 80000, 60),
    ("balcony", "Balkonni tozalash", "Уборка балкона", 50000, 30),
    ("ironing", "Kiyim dazmollash (1 soat)", "Глажка (1 час)", 50000, 60),
    ("cabinets", "Oshxona shkaflari ichi", "Кухонные шкафы внутри", 60000, 45),
]
# Inglizcha nomlar: boshlang'ich katalog uchun (eski bazada ham shu yerdan to'ldiriladi)
AREAS_EN = {"yunusobod": "Yunusabad", "mirzo-ulugbek": "Mirzo Ulugbek", "mirobod": "Mirabad", "yakkasaroy": "Yakkasaray", "shayxontohur": "Shaykhantakhur",
            "chilonzor": "Chilanzar", "olmazor": "Almazar", "uchtepa": "Uchtepa", "yashnobod": "Yashnabad", "sergeli": "Sergeli", "yangihayot": "Yangihayot",
            "bektemir": "Bektemir"}
SERVICES_EN = {
    "standard": ("Regular cleaning", "Dusting, floors, kitchen and bathroom surfaces, taking out the rubbish."),
    "deep": ("Deep cleaning", "Corners, skirting boards, behind furniture, heavy grease and limescale."),
    "after-renovation": ("After renovation", "Building dust, paint and cement marks, removed with special products."),
    "move-in-out": ("Move-in / move-out", "A full clean of an empty home, cupboards included."),
    "office": ("Office cleaning", "Desks, floors, shared areas and toilets."),
}
EXTRAS_EN = {"oven": "Inside the oven", "fridge": "Inside the fridge", "windows": "Window washing", "balcony": "Balcony cleaning",
             "ironing": "Ironing (1 hour)", "cabinets": "Inside kitchen cabinets"}

DEFAULT_SETTINGS = {
    "booking": {"min_lead_hours": 3, "max_days_ahead": 60, "work_start": 8, "work_end": 20, "free_cancel_hours": 12,
                "late_refund_percent": 50, "max_active_bookings": 10, "min_order_total": 0},
    "contact": {"phone": "+998 90 000 00 00", "email": "hello@saranjom.uz", "telegram": "saranjom", "instagram": "",
                "address_uz": "", "address_ru": "", "address_en": "", "hours_uz": "", "hours_ru": "", "hours_en": ""},
    "commission": {"bps": 2000},
    "general": {"tagline_uz": "Uyingiz ozoda. Vaqtingiz o'zingizniki.", "tagline_ru": "Ваш дом в порядке. Ваше время — ваше.", "tagline_en": "A clean home. Your time is your own.",
                "default_language": "uz", "allow_customer_signup": True, "allow_cleaner_signup": True,
                "maintenance": False, "maintenance_uz": "", "maintenance_ru": "", "maintenance_en": ""},
    "cleaners": {"require_documents": False},
    "notifications": {"admin_application": True, "admin_complaint": True, "admin_contact": True},
    "map": {"tracking_enabled": True, "tracking_window_hours": 3, "tiles_enabled": True},
    "contracts": {"company_name": "SARANJOM", "company_inn": "", "company_address": "", "company_director": "", "company_bank": "",
                  "offer_version": 1, "require_partner_agreement": False},
    "content": {"announcement_on": False, "announcement_kind": "info", "announcement_uz": "", "announcement_ru": "", "announcement_en": "",
                "terms_uz": "", "terms_ru": "", "terms_en": "", "privacy_uz": "", "privacy_ru": "", "privacy_en": ""},
}
PUBLIC_SETTINGS = ("booking", "contact", "general", "map")

# Eski bazaga (jumladan zaxiradan tiklanganiga) keyin qo'shilgan ustunlar
_TEXT = "TEXT NOT NULL DEFAULT ''"
ADDED_COLUMNS = (("sessions", "expires_at", "TEXT"), ("areas", "name_en", _TEXT), ("services", "name_en", _TEXT), ("services", "desc_en", _TEXT),
                 ("extras", "name_en", _TEXT), ("bookings", "service_name_en", _TEXT), ("bookings", "area_name_en", _TEXT),
                 ("users", "prefs", "TEXT NOT NULL DEFAULT '{}'"), ("areas", "lat", "REAL"), ("areas", "lng", "REAL"), ("addresses", "lat", "REAL"), ("addresses", "lng", "REAL"),
                 ("bookings", "addr_lat", "REAL"), ("bookings", "addr_lng", "REAL"), ("bookings", "terms", "TEXT"))


def connect() -> sqlite3.Connection:
    con = sqlite3.connect(sandbox.db_path(), timeout=15, isolation_level=None, check_same_thread=False)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    con.execute("PRAGMA journal_mode = WAL")
    con.execute("PRAGMA synchronous = NORMAL")
    con.execute("PRAGMA busy_timeout = 15000")
    return con


@contextmanager
def get_db(immediate: bool = False) -> Iterator[sqlite3.Connection]:
    """Tranzaksiya: muvaffaqiyatli chiqsa — commit, xato bo'lsa — rollback.
    immediate=True — yozish qulfini darhol oladi (poyga bo'lishi mumkin bo'lgan amallar uchun)."""
    con = connect()
    try:
        con.execute("BEGIN IMMEDIATE" if immediate else "BEGIN")
        yield con
        con.execute("COMMIT")
    except BaseException:
        if con.in_transaction:
            con.execute("ROLLBACK")
        raise
    finally:
        con.close()


def one(cur) -> dict | None:
    r = cur.fetchone()
    return dict(r) if r else None


def rows(cur) -> list[dict]:
    return [dict(r) for r in cur.fetchall()]


def get_setting(db, key: str) -> dict:
    r = db.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    # eski bazada yangi kalitlar bo'lmasligi mumkin: standart qiymat bilan to'ldiriladi
    return {**DEFAULT_SETTINGS[key], **json.loads(r["value"])} if r else dict(DEFAULT_SETTINGS[key])


def _allow_english(con: sqlite3.Connection) -> None:
    """Eski bazada users.lang faqat uz/ru. SQLite CHECK'ni ALTER bilan o'zgartira olmaydi, jadvalni qayta qurish esa
    bog'liq qatorlarni o'chirib yuborish xavfini tug'diradi. Shuning uchun faqat sxema matni almashtiriladi
    (SQLite hujjatidagi usul): ma'lumotlarga tegilmaydi, xato bo'lsa tranzaksiya bekor qilinadi."""
    old, new = "CHECK (lang IN ('uz', 'ru'))", "CHECK (lang IN ('uz', 'ru', 'en'))"
    sql = con.execute("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").fetchone()[0]
    if old not in sql:
        return
    version = con.execute("PRAGMA schema_version").fetchone()[0]
    con.execute("BEGIN IMMEDIATE")
    try:
        con.execute("PRAGMA writable_schema = ON")
        con.execute("UPDATE sqlite_master SET sql = ? WHERE type = 'table' AND name = 'users'", (sql.replace(old, new),))
        con.execute(f"PRAGMA schema_version = {int(version) + 1}")
        con.execute("PRAGMA writable_schema = OFF")
        if con.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise RuntimeError("Baza sxemasini yangilab bo'lmadi")
        con.execute("COMMIT")
    except BaseException:
        con.execute("ROLLBACK")
        con.execute("PRAGMA writable_schema = RESET")
        raise


def _english_names(con: sqlite3.Connection) -> None:
    """Bo'sh inglizcha nomlarni to'ldiradi. Administrator o'zgartirgan yozuvga tegilmaydi (o'zbekcha nomi mos kelishi shart)."""
    for slug, uz, *_ in AREAS:
        con.execute("UPDATE areas SET name_en = ? WHERE slug = ? AND name_uz = ? AND name_en = ''", (AREAS_EN[slug], slug, uz))
    for slug, uz, *_ in SERVICES:
        name, desc = SERVICES_EN[slug]
        con.execute("UPDATE services SET name_en = ?, desc_en = ? WHERE slug = ? AND name_uz = ? AND name_en = ''", (name, desc, slug, uz))
    for slug, uz, *_ in EXTRAS:
        con.execute("UPDATE extras SET name_en = ? WHERE slug = ? AND name_uz = ? AND name_en = ''", (EXTRAS_EN[slug], slug, uz))
    for table, ref in (("services", "service"), ("areas", "area")):
        con.execute(f"UPDATE bookings SET {ref}_name_en = (SELECT name_en FROM {table} WHERE {table}.id = bookings.{ref}_id) "
                    f"WHERE {ref}_name_en = '' AND EXISTS (SELECT 1 FROM {table} WHERE {table}.id = bookings.{ref}_id AND name_en <> '')")


def init_db() -> None:
    con = connect()
    try:
        con.executescript(SCHEMA)
        for table, column, kind in ADDED_COLUMNS:
            if column not in [r[1] for r in con.execute(f"PRAGMA table_info({table})").fetchall()]:
                con.execute(f"ALTER TABLE {table} ADD COLUMN {column} {kind}")
        _allow_english(con)
        n = con.execute("SELECT COUNT(*) FROM areas").fetchone()[0]
        if n == 0:
            for i, (slug, uz, ru, sur) in enumerate(AREAS, 1):
                con.execute("INSERT INTO areas (slug, name_uz, name_ru, surcharge, sort) VALUES (?, ?, ?, ?, ?)", (slug, uz, ru, sur, i))
            for i, s in enumerate(SERVICES, 1):
                con.execute("INSERT INTO services (slug, name_uz, name_ru, desc_uz, desc_ru, icon, base_price, price_per_room, "
                            "price_per_bathroom, base_minutes, minutes_per_room, minutes_per_bathroom, sort) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                            (*s, i))
            for i, e in enumerate(EXTRAS, 1):
                con.execute("INSERT INTO extras (slug, name_uz, name_ru, price, minutes, sort) VALUES (?, ?, ?, ?, ?, ?)", (*e, i))
        _english_names(con)
        for slug, (lat, lng) in geo.AREA_CENTERS.items():
            con.execute("UPDATE areas SET lat = ?, lng = ? WHERE slug = ? AND lat IS NULL", (lat, lng, slug))
        checklists.backfill(con)
        for k, v in DEFAULT_SETTINGS.items():
            con.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (k, json.dumps(v)))
    finally:
        con.close()
