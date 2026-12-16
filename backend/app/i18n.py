"""Server xabarlari: kalit — o'zbekcha matn, tarjima — ruscha. Til `lang` cookie yoki Accept-Language'dan olinadi."""
import re
from contextvars import ContextVar

from .messages_ru import RU

current_lang: ContextVar[str] = ContextVar("current_lang", default="uz")
SUPPORTED = ("uz", "ru")


def detect_lang(cookie_header: str = "", accept_language: str = "") -> str:
    m = re.search(r"(?:^|;\s*)lang=(uz|ru)\b", cookie_header or "")
    if m:
        return m.group(1)
    for part in (accept_language or "").split(","):
        code = part.split(";")[0].strip().lower()[:2]
        if code in SUPPORTED:
            return code
    return "uz"


def tr(text: str, **params) -> str:
    out = RU.get(text, text) if current_lang.get() == "ru" else text
    return out.format(**params) if params else out
