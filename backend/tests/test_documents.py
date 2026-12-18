"""Tozalovchi hujjatlari, qayta ariza va buyurtmadagi shaxsiy ma'lumotlar."""
import io
import urllib.error

import pytest
from starlette.testclient import TestClient

import app.persist as persist
from app.config import settings
from app.db import get_db
from app.main import app

from .conftest import H, PASSWORD, add_address, book, make_user

JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 200
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 200
PDF = b"%PDF-1.7\n" + b"x" * 200


def put_doc(client, kind="id_card", content=JPEG, ctype="image/jpeg"):
    return client.put(f"/api/cleaner/documents/{kind}", headers={**H, "Content-Type": ctype}, content=content)


def docs(client):
    return client.get("/api/cleaner/documents").json()["items"]


def stored_files(user_id):
    return sorted(p.name for p in (settings.UPLOAD_DIR / "docs").glob(f"{user_id}-*"))


# ---------------- Yuklash ----------------
@pytest.mark.parametrize("content,mime", [(JPEG, "image/jpeg"), (PNG, "image/png"), (PDF, "application/pdf")])
def test_applicant_uploads_a_document_and_reads_it_back(content, mime):
    worker, w = make_user("cleaner", approved=False)
    r = put_doc(worker, content=content, ctype="application/octet-stream")      # tur sarlavhadan emas, fayldan aniqlanadi
    assert r.status_code == 200, r.text
    [doc] = docs(worker)
    assert doc["kind"] == "id_card" and doc["mime"] == mime and doc["size"] == len(content)
    got = worker.get(f"/api/documents/{doc['id']}")
    assert got.status_code == 200 and got.content == content and got.headers["content-type"] == mime
    assert got.headers["x-content-type-options"] == "nosniff" and got.headers["content-disposition"].startswith("inline")
    assert got.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("content", [b"<html><script>alert(1)</script></html>", b"", b"MZ\x90\x00" + b"\x00" * 50, b"GIF89a" + b"\x00" * 20])
def test_only_real_images_and_pdf_are_accepted(content):
    worker, w = make_user("cleaner", approved=False)
    assert put_doc(worker, content=content).status_code in (415, 422)
    assert docs(worker) == [] and stored_files(w["id"]) == []


def test_unknown_document_kind_is_refused():
    worker, _ = make_user("cleaner", approved=False)
    assert put_doc(worker, kind="passport_of_someone_else").status_code == 404


def test_size_limit_applies_to_uploads_only(monkeypatch):
    worker, w = make_user("cleaner", approved=False)
    monkeypatch.setattr(settings, "MAX_IMAGE_MB", 1)
    assert put_doc(worker, content=JPEG + b"\x00" * (1024 * 1024)).status_code == 413
    assert put_doc(worker, content=JPEG + b"\x00" * 200_000).status_code == 200          # 64 KB dan katta, lekin ruxsat
    cust, _ = make_user("customer")
    big = {"label": "Uy", "area_id": 1, "street": "x" * 70_000}
    assert cust.post("/api/addresses", headers=H, json=big).status_code == 413            # boshqa yo'llarda 64 KB qoladi


def test_uploading_again_replaces_the_old_file():
    worker, w = make_user("cleaner", approved=False)
    put_doc(worker)
    first = stored_files(w["id"])
    put_doc(worker, content=PNG)
    assert len(docs(worker)) == 1 and docs(worker)[0]["mime"] == "image/png"
    assert len(stored_files(w["id"])) == 1 and stored_files(w["id"]) != first


def test_owner_can_delete_a_document():
    worker, w = make_user("cleaner", approved=False)
    put_doc(worker)
    assert worker.delete("/api/cleaner/documents/id_card", headers=H).status_code == 200
    assert docs(worker) == [] and stored_files(w["id"]) == []
    assert worker.delete("/api/cleaner/documents/id_card", headers=H).status_code == 404


# ---------------- Kim ko'ra oladi ----------------
def test_only_the_owner_and_admin_can_see_a_document():
    worker, w = make_user("cleaner", approved=False)
    put_doc(worker)
    doc_id = docs(worker)[0]["id"]
    other, _ = make_user("cleaner")
    customer, _ = make_user("customer")
    admin, a = make_user("admin")
    assert other.get(f"/api/documents/{doc_id}").status_code == 404
    assert customer.get(f"/api/documents/{doc_id}").status_code == 404
    assert TestClient(app).get(f"/api/documents/{doc_id}").status_code == 401
    assert admin.get(f"/api/documents/{doc_id}").status_code == 200
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM audit_logs WHERE actor_id = ? AND action = 'document_viewed' AND target_id = ?", (a["id"], w["id"])).fetchone()[0] == 1
    listed = next(c for c in admin.get("/api/admin/cleaners").json()["items"] if c["id"] == w["id"])
    assert listed["documents"] == [{"id": doc_id, "kind": "id_card"}]
    assert customer.put("/api/cleaner/documents/id_card", headers=H, content=JPEG).status_code == 403


def test_upload_needs_the_csrf_header():
    worker, _ = make_user("cleaner", approved=False)
    assert worker.put("/api/cleaner/documents/id_card", content=JPEG).status_code == 403


def test_deleting_the_account_removes_documents_and_bio():
    worker, w = make_user("cleaner", approved=False)
    put_doc(worker)
    worker.patch("/api/cleaner/profile", headers=H, json={"bio": "Men haqimda shaxsiy ma'lumot"})
    assert worker.post("/api/account/delete", headers=H, json={"password": PASSWORD}).status_code == 200
    assert stored_files(w["id"]) == []
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM cleaner_documents WHERE user_id = ?", (w["id"],)).fetchone()[0] == 0
        assert db.execute("SELECT bio FROM cleaner_profiles WHERE user_id = ?", (w["id"],)).fetchone()[0] is None


# ---------------- Supabase Storage yoqilganda ----------------
@pytest.fixture
def cloud(monkeypatch):
    box = {"objects": {}, "fail": False}

    def fake(method, path, data=None, ctype="application/json", extra=None, timeout=60):
        if box["fail"]:
            raise urllib.error.URLError("down")
        key = path.split("/", 2)[-1]
        if method == "POST":
            box["objects"][key] = data
        elif method == "DELETE":
            box["objects"].pop(key, None)
        elif key not in box["objects"]:
            raise urllib.error.HTTPError("u", 404, "no", {}, io.BytesIO(b""))
        return box["objects"].get(key, b"")

    monkeypatch.setattr(persist, "_req", fake)
    monkeypatch.setattr(settings, "SUPABASE_URL", "http://storage.invalid")
    monkeypatch.setattr(settings, "SUPABASE_SERVICE_KEY", "test-key")
    return box


def test_documents_survive_a_wiped_disk(cloud):
    worker, w = make_user("cleaner", approved=False)
    assert put_doc(worker).status_code == 200
    [key] = cloud["objects"]
    assert key.startswith(f"docs/{w['id']}-")
    for p in (settings.UPLOAD_DIR / "docs").glob(f"{w['id']}-*"):
        p.unlink()                                                   # Render qayta ishga tushdi
    assert worker.get(f"/api/documents/{docs(worker)[0]['id']}").content == JPEG
    worker.delete("/api/cleaner/documents/id_card", headers=H)
    assert cloud["objects"] == {}


def test_a_failed_cloud_upload_is_not_reported_as_saved(cloud):
    worker, w = make_user("cleaner", approved=False)
    cloud["fail"] = True
    assert put_doc(worker).status_code == 503
    assert docs(worker) == [] and stored_files(w["id"]) == []


# ---------------- Qayta ariza ----------------
def test_rejected_applicant_can_apply_again():
    worker, w = make_user("cleaner", approved=False)
    admin, a = make_user("admin")
    assert worker.post("/api/cleaner/reapply", headers=H).status_code == 409             # hali ko'rib chiqilmoqda
    admin.post(f"/api/admin/cleaners/{w['id']}/reject", headers=H, json={"reason": "Hujjat yetarli emas"})
    assert worker.post("/api/cleaner/reapply", headers=H).status_code == 200
    profile = worker.get("/api/cleaner/dashboard").json()["profile"]
    assert profile["status"] == "pending" and profile["reject_reason"] is None
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND type = 'application_new' AND is_read = 0", (a["id"],)).fetchone()[0] >= 1
    ok_worker, _ = make_user("cleaner")
    assert ok_worker.post("/api/cleaner/reapply", headers=H).status_code == 409


# ---------------- Buyurtmadagi shaxsiy ma'lumot ----------------
def test_cancelled_booking_hides_contacts_and_address_from_the_other_side():
    cust, _ = make_user("customer")
    worker, _ = make_user("cleaner")
    admin, _ = make_user("admin")
    bid = book(cust, add_address(cust), days=4).json()["booking"]["id"]
    worker.post(f"/api/bookings/{bid}/accept", headers=H)
    cust.post(f"/api/bookings/{bid}/cancel", headers=H, json={})
    seen = worker.get(f"/api/bookings/{bid}").json()["booking"]
    assert seen["status"] == "cancelled" and "address" not in seen and not (seen.get("customer") or {}).get("phone")
    mine = cust.get(f"/api/bookings/{bid}").json()["booking"]
    assert mine["address"]["street"] and not mine["cleaner"].get("phone")
    assert admin.get(f"/api/bookings/{bid}").json()["booking"]["customer"]["phone"]


def test_confirming_twice_notifies_once():
    cust, _ = make_user("customer")
    worker, w = make_user("cleaner")
    bid = book(cust, add_address(cust), days=5).json()["booking"]["id"]
    worker.post(f"/api/bookings/{bid}/accept", headers=H)
    with get_db() as db:
        db.execute("UPDATE bookings SET status = 'completed' WHERE id = ?", (bid,))
    assert [cust.post(f"/api/bookings/{bid}/confirm", headers=H).status_code for _ in range(3)] == [200, 200, 200]
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND type = 'work_confirmed'", (w["id"],)).fetchone()[0] == 1
        assert db.execute("SELECT COUNT(*) FROM booking_events WHERE booking_id = ? AND type = 'confirmed'", (bid,)).fetchone()[0] == 1
