"""Ilova sozlamalari. Qiymatlar muhit o'zgaruvchilaridan (yoki .env fayldan) olinadi."""
import os
import re
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent      # backend/
ROOT_DIR = BASE_DIR.parent                              # loyiha ildizi: backend/ + frontend/ + .env + data/
FRONTEND_DIR = ROOT_DIR / "frontend"


def _load_dotenv() -> None:
    """Kichik .env o'quvchi (qo'shimcha kutubxonasiz)."""
    env_file = ROOT_DIR / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.strip()
        if value[:1] in ('"', "'") and value.find(value[0], 1) > 0:
            value = value[1:value.find(value[0], 1)]          # qo'shtirnoq ichi o'zgarmaydi
        else:
            value = re.split(r"(?:^|\s+)#", value, maxsplit=1)[0]   # "KEY=1   # izoh" va "KEY=   # izoh"
        os.environ.setdefault(key.strip(), value)


_load_dotenv()


# README va kirish sahifasida ochiq yozilgan demo paroli. Productionda u faqat alohida demo bazada (qum maydoni, app/sandbox.py) ishlaydi:
# asosiy bazadagi hisob bu parol bilan bloklanadi.
PUBLISHED_DEMO_PASSWORD = "Saranjom-2026"


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).lower() in ("1", "true", "yes", "on")


class Settings:
    ENV: str = os.getenv("APP_ENV", "development")
    DATA_DIR: Path = Path(os.getenv("DATA_DIR", ROOT_DIR / "data"))
    DB_PATH: Path = Path(os.getenv("DB_PATH", DATA_DIR / "app.db"))
    UPLOAD_DIR: Path = Path(os.getenv("UPLOAD_DIR", DATA_DIR / "uploads"))
    STATIC_DIR: Path = Path(os.getenv("STATIC_DIR", FRONTEND_DIR))

    JWT_ALGORITHM: str = "HS256"
    TOKEN_TTL_HOURS: int = int(os.getenv("TOKEN_TTL_HOURS", "168"))  # 7 kun
    COOKIE_NAME: str = "access_token"
    COOKIE_SECURE: bool = _bool("COOKIE_SECURE", ENV == "production")

    # Kirish sahifasida tayyor demo hisoblarni ko'rsatish (haqiqiy ishga tushirishda false)
    DEMO_MODE: bool = _bool("DEMO_MODE", False)
    # Productionda demo hisoblar asosiy bazada EMAS, alohida demo bazada yashaydi: hamma biladigan parol bilan kirgan odam
    # haqiqiy ma'lumotni ko'ra olmaydi va buzolmaydi. Demo rejim productionda faqat shu bilan yoqiladi.
    DEMO_SANDBOX: bool = _bool("DEMO_SANDBOX", ENV == "production" and DEMO_MODE)
    DEMO_DB_PATH: Path = Path(os.getenv("DEMO_DB_PATH", DATA_DIR / "demo" / "demo.db"))
    DEMO_UPLOAD_DIR: Path = Path(os.getenv("DEMO_UPLOAD_DIR", DATA_DIR / "demo" / "uploads"))
    DEMO_RESET_HOURS: float = float(os.getenv("DEMO_RESET_HOURS", "6") or 6)
    # Shu emaillar (vergul bilan) ro'yxatdan o'tganda yoki ishga tushganda admin bo'ladi
    ADMIN_EMAILS: set = {e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()}

    # Doimiy saqlash (Render bepul diski har qayta ishga tushganda tozalanadi): Supabase Storage + users_view
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    SUPABASE_SERVICE_KEY: str = os.getenv("SUPABASE_SERVICE_KEY", "").strip()
    SUPABASE_BUCKET: str = os.getenv("SUPABASE_BUCKET", "saranjom-data").strip()
    BACKUP_EVERY_SEC: int = int(os.getenv("BACKUP_EVERY_SEC", "20"))
    USERS_SYNC_SEC: int = int(os.getenv("USERS_SYNC_SEC", "30"))

    # O'zimizning proksi (Render, nginx...) soni. 0 — X-Forwarded-For'ga umuman ishonilmaydi (to'g'ridan-to'g'ri ulanish).
    # N > 0 bo'lsa, IP sifatida sarlavhaning O'NGDAN N-yozuvi olinadi: uni mijoz soxtalashtira olmaydi.
    TRUSTED_PROXY_HOPS: int = max(0, min(5, int(os.getenv("TRUSTED_PROXY_HOPS", "0") or 0)))
    # Chekka (Cloudflare) mijoz IP'sini o'zi yozib qo'yadigan sarlavha, masalan "cf-connecting-ip". Faqat TRUSTED_PROXY_HOPS > 0 bo'lsa ishlatiladi.
    CLIENT_IP_HEADER: str = os.getenv("CLIENT_IP_HEADER", "").strip().lower()
    MAX_IMAGE_MB: int = 8
    LOGIN_ATTEMPTS: int = 8
    LOGIN_WINDOW_SEC: int = 300
    REGISTER_PER_HOUR: int = int(os.getenv("REGISTER_PER_HOUR", "20"))
    MAX_JSON_BODY: int = 64 * 1024
    MAX_UPLOAD_BODY: int = 12 * 1024 * 1024

    CODE_TTL_MIN: int = int(os.getenv("CODE_TTL_MIN", "10"))
    CODE_MAX_ATTEMPTS: int = 5
    # Ro'yxatdan o'tishda email kodi: auto — email yuborish sozlangan bo'lsa; 1 — doim; 0 — so'ralmaydi
    REQUIRE_EMAIL_CODE: str = os.getenv("REQUIRE_EMAIL_CODE", "auto").strip().lower()
    SHORT_SESSION_HOURS: int = int(os.getenv("SHORT_SESSION_HOURS", "12"))     # "meni eslab qol" belgilanmaganda
    CODE_RESEND_SEC: int = int(os.getenv("CODE_RESEND_SEC", "60"))

    PUBLIC_URL: str = (os.getenv("PUBLIC_URL") or os.getenv("RENDER_EXTERNAL_URL") or "http://localhost:8000").rstrip("/")

    # Email: SMTP yoki Gmail ko'prigi (Google Apps Script). Berilmasa — dev/demo'da kod javobda qaytariladi
    SMTP_HOST: str = os.getenv("SMTP_HOST", "")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM: str = os.getenv("SMTP_FROM", "SARANJOM <no-reply@saranjom.uz>")
    EMAIL_RELAY_URL: str = os.getenv("EMAIL_RELAY_URL", "").strip()
    EMAIL_RELAY_TOKEN: str = os.getenv("EMAIL_RELAY_TOKEN", "").strip()

    def __init__(self) -> None:
        self.DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        self.SECRET_KEY = os.getenv("SECRET_KEY") or self._persistent_secret()
        prod = self.ENV == "production"
        # Test to'lov va "kod javobda" rejimi faqat dev/demo'da; productionda hech qachon yoqilmaydi
        self.DEV_CODES: bool = not prod and _bool("DEV_CODES", True)
        self.PAYMENT_TEST_MODE: bool = _bool("PAYMENT_TEST_MODE", not prod) if not prod else (self.DEMO_MODE and _bool("PAYMENT_TEST_MODE", False))

    @property
    def demo_login(self) -> bool:
        """Kirish sahifasidagi tayyor demo hisoblar: lokalda va productionda faqat qum maydoni bilan."""
        return self.DEMO_MODE and (self.ENV != "production" or self.DEMO_SANDBOX)

    @property
    def email_code_required(self) -> bool:
        return self.REQUIRE_EMAIL_CODE == "1" or (self.REQUIRE_EMAIL_CODE != "0" and self.email_enabled)

    @property
    def email_enabled(self) -> bool:
        return bool(self.SMTP_HOST or self.EMAIL_RELAY_URL)

    def _persistent_secret(self) -> str:
        if self.ENV == "production":
            raise RuntimeError("Production rejimida SECRET_KEY muhit o'zgaruvchisi majburiy")
        key_file = self.DATA_DIR / ".secret_key"
        if key_file.exists():
            return key_file.read_text().strip()
        key = secrets.token_urlsafe(48)
        key_file.write_text(key)
        return key


settings = Settings()
