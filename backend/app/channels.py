"""Email yuborish: SMTP yoki Gmail ko'prigi (Google Apps Script, HTTPS). Kodlar ochiq saqlanmaydi va loglarga yozilmaydi."""
import json
import logging
import smtplib
import ssl
import urllib.error
import urllib.request
from email.message import EmailMessage

from . import sandbox
from .config import settings

log = logging.getLogger("saranjom.channels")


def _relay(to: str, subject: str, body: str) -> None:
    """Gmail ko'prigi (Apps Script) orqali HTTPS bilan yuborish. Xatoning sababi Render loglariga yoziladi."""
    payload = json.dumps({"token": settings.EMAIL_RELAY_TOKEN, "to": to, "subject": subject, "body": body, "name": "SARANJOM"}).encode()
    req = urllib.request.Request(settings.EMAIL_RELAY_URL, data=payload, method="POST",
                                 headers={"Content-Type": "text/plain;charset=utf-8",
                                          "User-Agent": "Mozilla/5.0 (compatible; Saranjom/1.0)", "Accept": "application/json,*/*"})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:      # Apps Script 302 bilan yo'naltiradi — urllib o'zi ergashadi
            raw = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code} {e.reason} (deploy 'Who has access: Anyone' va URL /exec bilan tugashi kerak)") from None
    try:
        res = json.loads(raw)
    except ValueError:
        raise RuntimeError("ko'prik JSON qaytarmadi: " + raw[:80].replace("\n", " ")) from None
    if not res.get("ok"):
        raise RuntimeError("ko'prik rad etdi: " + str(res.get("error") or "noma'lum"))


def _smtp(to: str, subject: str, body: str) -> None:
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = settings.SMTP_FROM, to, subject
    msg.set_content(body)
    ctx = ssl.create_default_context()
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as s:
        s.starttls(context=ctx)
        if settings.SMTP_USER:
            s.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        s.send_message(msg)


def send_email(to: str, subject: str, body: str) -> bool:
    """True — provayderga topshirildi. Sozlanmagan yoki xato bo'lsa False (asosiy amal buzilmaydi)."""
    if not settings.email_enabled or sandbox.active():       # demo bazadan haqiqiy xat ketmaydi
        return False
    try:
        if settings.EMAIL_RELAY_URL:
            _relay(to, subject, body)
        else:
            _smtp(to, subject, body)
        return True
    except Exception as e:  # noqa: BLE001
        log.warning("Email yuborilmadi: %s: %s", type(e).__name__, str(e)[:200])
        return False


CODE_TEXT = {
    "uz": ("SARANJOM: parolni tiklash kodi", "Parolni tiklash kodingiz: {code}\nKod {min} daqiqa amal qiladi. Siz so'ramagan bo'lsangiz, xatni e'tiborsiz qoldiring."),
    "ru": ("SARANJOM: код восстановления пароля", "Ваш код восстановления пароля: {code}\nКод действует {min} мин. Если вы не запрашивали его, проигнорируйте письмо."),
    "en": ("SARANJOM: password reset code", "Your password reset code: {code}\nThe code is valid for {min} minutes. If you did not ask for it, ignore this email."),
}


SIGNUP_TEXT = {
    "uz": ("SARANJOM: emailni tasdiqlash kodi", "Ro'yxatdan o'tishni yakunlash kodingiz: {code}\nKod {min} daqiqa amal qiladi. Siz so'ramagan bo'lsangiz, xatni e'tiborsiz qoldiring."),
    "ru": ("SARANJOM: код подтверждения email", "Ваш код для завершения регистрации: {code}\nКод действует {min} мин. Если вы не запрашивали его, проигнорируйте письмо."),
    "en": ("SARANJOM: confirm your email", "Your code to finish signing up: {code}\nThe code is valid for {min} minutes. If you did not ask for it, ignore this email."),
}


def send_signup_code(to: str, code: str, lang: str) -> bool:
    subject, body = SIGNUP_TEXT.get(lang, SIGNUP_TEXT["uz"])
    return send_email(to, subject, body.format(code=code, min=settings.CODE_TTL_MIN))


def send_reset_code(to: str, code: str, lang: str) -> bool:
    subject, body = CODE_TEXT.get(lang, CODE_TEXT["uz"])
    return send_email(to, subject, body.format(code=code, min=settings.CODE_TTL_MIN))
