"""Server xabarlari: kalit — o'zbekcha matn, tarjimalar — ruscha va inglizcha. Til `lang` cookie yoki Accept-Language'dan olinadi."""
import re
from contextvars import ContextVar

from .messages_en import EN
from .messages_ru import RU

current_lang: ContextVar[str] = ContextVar("current_lang", default="uz")
SUPPORTED = ("uz", "ru", "en")
DICTS = {"ru": RU, "en": EN}


def detect_lang(cookie_header: str = "", accept_language: str = "") -> str:
    m = re.search(r"(?:^|;\s*)lang=(uz|ru|en)\b", cookie_header or "")
    if m:
        return m.group(1)
    for part in (accept_language or "").split(","):
        code = part.split(";")[0].strip().lower()[:2]
        if code in SUPPORTED:
            return code
    return "uz"


def tr(text: str, **params) -> str:
    out = DICTS.get(current_lang.get(), {}).get(text, text)
    return out.format(**params) if params else out
