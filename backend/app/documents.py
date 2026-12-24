"""Tozalovchi hujjatlari fayllari. Turi fayl mazmunidan aniqlanadi (brauzer aytganiga ishonilmaydi),
nomi tasodifiy; Supabase yoqilgan bo'lsa nusxa yopiq bucket'da saqlanadi (Render diski vaqtinchalik)."""
import logging
import secrets

from . import persist, sandbox
from .config import settings

log = logging.getLogger("saranjom")

KINDS = ("id_card", "photo", "reference")
EXTENSIONS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf"}


def sniff(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    return None


def _path(name: str):
    return sandbox.upload_dir() / "docs" / name


def _cloud() -> bool:
    """Bulut nusxasi: demo bazadagi fayllar bulutga yuklanmaydi va u yerdan o'qilmaydi."""
    return persist.enabled() and not sandbox.active()


def save(user_id: int, data: bytes, mime: str) -> str:
    """Faylni yozadi va nomini qaytaradi. Bulutga yuklanmasa — xato (saqlandi deb aytilmaydi)."""
    name = f"{user_id}-{secrets.token_hex(16)}.{EXTENSIONS[mime]}"
    path = _path(name)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    if _cloud():
        try:
            persist.upload(f"docs/{name}", data, mime)
        except Exception:
            path.unlink(missing_ok=True)
            raise
    return name


def load(name: str) -> bytes | None:
    path = _path(name)
    if path.is_file():
        return path.read_bytes()
    if not _cloud():
        return None
    data = persist.download(f"docs/{name}")
    if data is not None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return data


def erase(names: list[str]) -> None:
    for name in names:
        _path(name).unlink(missing_ok=True)
        if _cloud():
            try:
                persist.remove(f"docs/{name}")
            except Exception as e:  # noqa: BLE001 — bulutdan o'chirilmasa so'rov baribir bajariladi, logda qoladi
                log.warning("Bulutdagi hujjatni o'chirib bo'lmadi (%s): %s", name, type(e).__name__)
