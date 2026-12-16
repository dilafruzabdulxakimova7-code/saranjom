"""Administrator yaratish (lokal): python -m scripts.create_admin email@example.com
Parol so'raladi (ekranda ko'rinmaydi). Render'da esa ADMIN_EMAILS + ADMIN_PASSWORD env ishlatiladi."""
import getpass
import sys

from app.db import get_db, init_db, one
from app.security import hash_password, password_problem


def main() -> None:
    if len(sys.argv) != 2 or "@" not in sys.argv[1]:
        sys.exit("Ishlatilishi: python -m scripts.create_admin email@example.com")
    email = sys.argv[1].strip().lower()
    pw = getpass.getpass("Parol: ")
    problem = password_problem(pw)
    if problem:
        sys.exit(f"Parol yaroqsiz: {problem}")
    init_db()
    with get_db(immediate=True) as db:
        u = one(db.execute("SELECT id FROM users WHERE email = ?", (email,)))
        if u:
            db.execute("UPDATE users SET role = 'admin', password_hash = ?, is_active = 1 WHERE id = ?", (hash_password(pw), u["id"]))
        else:
            db.execute("INSERT INTO users (full_name, email, password_hash, role, email_verified) VALUES ('Administrator', ?, ?, 'admin', 1)", (email, hash_password(pw)))
    print("Tayyor:", email)


if __name__ == "__main__":
    main()
