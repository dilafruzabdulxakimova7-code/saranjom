"""So'rov tanalarini tekshirish (Pydantic v2). Xato matnlari server tilida qaytadi."""
import re
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from . import geo

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


def _point(lat, lng) -> None:
    """Koordinata juft bo'lishi va O'zbekiston atrofida bo'lishi shart."""
    if (lat is None) != (lng is None) or (lat is not None and not geo.valid_point(lat, lng)):
        raise ValueError("Joylashuv noto'g'ri")


def _email(v: str) -> str:
    v = v.strip().lower()
    if not EMAIL_RE.match(v) or len(v) > 120:
        raise ValueError("Email noto'g'ri")
    return v


class RegisterIn(Strict):
    full_name: str = Field(min_length=2, max_length=80)
    email: str
    phone: Optional[str] = Field(default=None, max_length=30)
    password: str = Field(min_length=8, max_length=128)
    role: Literal["customer", "cleaner"] = "customer"
    lang: Literal["uz", "ru", "en"] = "uz"
    accept_terms: bool
    code: Optional[str] = Field(default=None, pattern=r"^\d{6}$")      # email tasdiqlash kodi

    _e = field_validator("email")(lambda cls, v: _email(v))

    @field_validator("accept_terms")
    @classmethod
    def _terms(cls, v):
        if not v:
            raise ValueError("Qoidalarga rozilik berishingiz kerak")
        return v


class LoginIn(Strict):
    login: str = Field(min_length=3, max_length=120)      # email yoki telefon
    password: str = Field(min_length=1, max_length=128)
    remember: bool = True


class ForgotIn(Strict):
    email: str
    _e = field_validator("email")(lambda cls, v: _email(v))


class ResetIn(Strict):
    email: str
    code: str = Field(pattern=r"^\d{6}$")
    password: str = Field(min_length=8, max_length=128)
    _e = field_validator("email")(lambda cls, v: _email(v))


class ProfileIn(Strict):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    phone: Optional[str] = Field(default=None, max_length=30)
    lang: Optional[Literal["uz", "ru", "en"]] = None


class PrefsIn(Strict):
    chat: bool
    offers: bool


class PasswordIn(Strict):
    current: str = Field(min_length=1, max_length=128)
    new: str = Field(min_length=8, max_length=128)


class PasskeyOptionsIn(Strict):
    password: str = Field(min_length=1, max_length=128)


class PasskeyIn(Strict):
    challenge_id: str = Field(min_length=1, max_length=64)
    credential: dict
    name: str = Field(min_length=1, max_length=60)


class PasskeyLoginIn(Strict):
    challenge_id: str = Field(min_length=1, max_length=64)
    credential: dict
    remember: bool = True


class DeleteAccountIn(Strict):
    password: str = Field(min_length=1, max_length=128)


class AddressIn(Strict):
    label: str = Field(min_length=1, max_length=40)
    area_id: int
    street: str = Field(min_length=3, max_length=160)
    apartment: Optional[str] = Field(default=None, max_length=40)
    notes: Optional[str] = Field(default=None, max_length=300)
    lat: Optional[float] = None                 # xaritada belgilangan nuqta (ixtiyoriy)
    lng: Optional[float] = None

    @model_validator(mode="after")
    def _check_point(self):
        _point(self.lat, self.lng)
        return self


class LocationIn(Strict):
    lat: float
    lng: float
    accuracy: Optional[float] = Field(default=None, ge=0, le=100_000)
    demo: bool = False                          # namoyish: brauzer simulyatsiya qilgan nuqta

    @model_validator(mode="after")
    def _check_point(self):
        _point(self.lat, self.lng)
        return self


class QuoteIn(Strict):
    service_id: int
    area_id: int
    rooms: int = Field(ge=1, le=20)
    bathrooms: int = Field(ge=0, le=10)
    extras: list[str] = Field(default_factory=list, max_length=12)


class BookingIn(Strict):
    service_id: int
    address_id: int
    rooms: int = Field(ge=1, le=20)
    bathrooms: int = Field(ge=0, le=10)
    extras: list[str] = Field(default_factory=list, max_length=12)
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    time: str = Field(pattern=r"^\d{2}:\d{2}$")
    payment_method: Literal["cash", "test_card"] = "cash"
    note: Optional[str] = Field(default=None, max_length=500)
    expected_total: Optional[int] = Field(default=None, ge=0)
    idempotency_key: Optional[str] = Field(default=None, min_length=8, max_length=64)


class ReasonIn(Strict):
    reason: Optional[str] = Field(default=None, max_length=300)


class TaskIn(Strict):
    done: bool


class CompleteIn(Strict):
    report: Optional[str] = Field(default=None, max_length=1000)


class AssignIn(Strict):
    cleaner_id: Optional[int] = None


class ReviewIn(Strict):
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = Field(default=None, max_length=1000)
    publish_ok: bool = False


class MessageIn(Strict):
    body: str = Field(min_length=1, max_length=2000)
    client_id: Optional[str] = Field(default=None, min_length=8, max_length=64)


class ComplaintIn(Strict):
    reason: str = Field(min_length=10, max_length=1000)


class ComplaintResolveIn(Strict):
    status: Literal["in_review", "resolved", "rejected"]
    resolution: Optional[str] = Field(default=None, max_length=1000)


class CleanerProfileIn(Strict):
    bio: Optional[str] = Field(default=None, max_length=600)
    experience_years: Optional[int] = Field(default=None, ge=0, le=60)
    is_available: Optional[bool] = None
    show_publicly: Optional[bool] = None
    area_ids: Optional[list[int]] = Field(default=None, max_length=20)


class RejectIn(Strict):
    reason: str = Field(min_length=3, max_length=300)


class ContactIn(Strict):
    name: str = Field(min_length=2, max_length=80)
    contact: str = Field(min_length=3, max_length=120)
    message: str = Field(min_length=5, max_length=1500)


class ServiceIn(Strict):
    slug: str = Field(pattern=r"^[a-z0-9-]{2,40}$")
    name_uz: str = Field(min_length=2, max_length=80)
    name_ru: str = Field(min_length=2, max_length=80)
    name_en: str = Field(default="", max_length=80)
    desc_uz: str = Field(default="", max_length=400)
    desc_ru: str = Field(default="", max_length=400)
    desc_en: str = Field(default="", max_length=400)
    icon: str = Field(default="sparkle", max_length=20)
    base_price: int = Field(ge=0, le=100_000_000)
    price_per_room: int = Field(ge=0, le=100_000_000)
    price_per_bathroom: int = Field(ge=0, le=100_000_000)
    base_minutes: int = Field(ge=15, le=1440)
    minutes_per_room: int = Field(ge=0, le=600)
    minutes_per_bathroom: int = Field(ge=0, le=600)
    is_active: bool = True


class ExtraIn(Strict):
    slug: str = Field(pattern=r"^[a-z0-9-]{2,40}$")
    name_uz: str = Field(min_length=2, max_length=80)
    name_ru: str = Field(min_length=2, max_length=80)
    name_en: str = Field(default="", max_length=80)
    price: int = Field(ge=0, le=100_000_000)
    minutes: int = Field(ge=0, le=600)
    is_active: bool = True


class SettlementIn(Strict):
    amount: int = Field(ge=-1_000_000_000, le=1_000_000_000)     # musbat: tozalovchiga to'landi; manfiy: komissiya qabul qilindi
    method: Literal["bank", "card", "cash"]
    note: Optional[str] = Field(default=None, max_length=200)

    @field_validator("amount")
    @classmethod
    def _non_zero(cls, v: int) -> int:
        if v == 0:
            raise ValueError("Summa 0 bo'lmasligi kerak")
        return v


class AgreementIn(Strict):
    accept: bool

    @field_validator("accept")
    @classmethod
    def _must_agree(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Shartnomani qabul qilish kerak")
        return v


class AreaIn(Strict):
    slug: str = Field(pattern=r"^[a-z0-9-]{2,40}$")
    name_uz: str = Field(min_length=2, max_length=80)
    name_ru: str = Field(min_length=2, max_length=80)
    name_en: str = Field(default="", max_length=80)
    surcharge: int = Field(ge=0, le=10_000_000)
    is_active: bool = True


class SettingsIn(Strict):
    commission_percent: float = Field(ge=0, le=50)
    min_lead_hours: int = Field(ge=0, le=72)
    max_days_ahead: int = Field(ge=1, le=365)
    work_start: int = Field(ge=0, le=23)
    work_end: int = Field(ge=1, le=24)
    free_cancel_hours: int = Field(ge=0, le=168)
    phone: str = Field(max_length=30)
    email: str = Field(max_length=120)
    telegram: str = Field(max_length=60)


class BlockIn(Strict):
    blocked: bool
    reason: Optional[str] = Field(default=None, max_length=300)


class RoleIn(Strict):
    role: Literal["customer", "cleaner", "admin"]


class HideIn(Strict):
    hidden: Optional[bool] = None
    featured: Optional[bool] = None
