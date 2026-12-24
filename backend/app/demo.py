"""Demo hisoblar ro'yxati (kirish sahifasidagi tayyor tugmalar uchun). Parol hammasiga bir xil va ochiq: PUBLISHED_DEMO_PASSWORD."""
from .config import PUBLISHED_DEMO_PASSWORD

ACCOUNTS = (
    ("customer", "malika@saranjom.uz", "Malika Karimova"),
    ("customer", "jasur@saranjom.uz", "Jasur Toshmatov"),
    ("customer", "aziz@saranjom.uz", "Aziz Rahimov"),
    ("customer", "elena@saranjom.uz", "Elena Petrova"),
    ("customer", "john@saranjom.uz", "John Smith"),
    ("cleaner", "nodira@saranjom.uz", "Nodira Yusupova"),
    ("cleaner", "sardor@saranjom.uz", "Sardor Aliyev"),
    ("cleaner", "gulnora@saranjom.uz", "Gulnora Saidova"),
    ("cleaner", "marina@saranjom.uz", "Marina Kim"),
    ("cleaner", "dilnoza@saranjom.uz", "Dilnoza Karimova"),
    ("admin", "admin@saranjom.uz", "Administrator"),
)
EMAILS = frozenset(email for _, email, _ in ACCOUNTS)


def public() -> dict:
    return {"password": PUBLISHED_DEMO_PASSWORD, "accounts": [{"role": r, "email": e, "name": n} for r, e, n in ACCOUNTS]}
