"""Rol panellari: tozalovchining oylik daromadi va administratorning CSV hisoboti."""
import csv
import io

from starlette.testclient import TestClient

from app.db import get_db
from app.main import app
from app.utils import now_local

from .conftest import H, add_address, book, make_user


def months_back(n):
    now = now_local()
    total = now.year * 12 + now.month - 1 - n
    return f"{total // 12:04d}-{total % 12 + 1:02d}"


def completed_job(customer, address, worker, days, month_offset):
    bid = book(customer, address, days=days).json()["booking"]["id"]
    worker.post(f"/api/bookings/{bid}/accept", headers=H)
    with get_db() as db:
        db.execute("UPDATE bookings SET status = 'completed', scheduled_at = ? WHERE id = ?", (f"{months_back(month_offset)}-10 10:00", bid))
        return bid, db.execute("SELECT cleaner_payout FROM bookings WHERE id = ?", (bid,)).fetchone()[0]


def test_cleaner_sees_earnings_for_the_last_six_months():
    cust, _ = make_user("customer")
    worker, _ = make_user("cleaner")
    address = add_address(cust)
    _, this_month = completed_job(cust, address, worker, 6, 0)
    _, two_ago = completed_job(cust, address, worker, 8, 2)
    completed_job(cust, address, worker, 9, 7)                 # olti oydan eski — grafikka kirmaydi
    monthly = worker.get("/api/cleaner/dashboard").json()["monthly"]
    assert [m["month"] for m in monthly] == [months_back(i) for i in range(5, -1, -1)]
    assert [m["total"] for m in monthly] == [0, 0, 0, two_ago, 0, this_month]


def test_admin_downloads_a_csv_report_for_a_period():
    cust, c = make_user("customer")
    worker, _ = make_user("cleaner")
    admin, a = make_user("admin")
    address = add_address(cust)
    with get_db() as db:      # elektron jadval formulasi sifatida bajarilishi mumkin bo'lgan ism
        db.execute("UPDATE users SET full_name = ? WHERE id = ?", ('=HYPERLINK("http://x","y")', c["id"]))
    bid, payout = completed_job(cust, address, worker, 11, 1)
    old, _ = completed_job(cust, address, worker, 12, 9)
    r = admin.get(f"/api/admin/reports/bookings.csv?from={months_back(1)}-01&to={months_back(1)}-28")
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"] and r.content.startswith(b"\xef\xbb\xbf")
    table = list(csv.DictReader(io.StringIO(r.content.decode("utf-8-sig"))))
    ids = [row["id"] for row in table]
    assert str(bid) in ids and str(old) not in ids
    row = table[ids.index(str(bid))]
    assert row["cleaner_payout"] == str(payout) and row["customer"].startswith("'=")
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM audit_logs WHERE actor_id = ? AND action = 'report_downloaded'", (a["id"],)).fetchone()[0] == 1


def test_report_is_for_admins_only_and_checks_dates():
    cust, _ = make_user("customer")
    admin, _ = make_user("admin")
    assert TestClient(app).get("/api/admin/reports/bookings.csv").status_code == 401
    assert cust.get("/api/admin/reports/bookings.csv").status_code == 403
    assert admin.get("/api/admin/reports/bookings.csv?from=yesterday").status_code == 422
    assert admin.get("/api/admin/reports/bookings.csv").status_code == 200
