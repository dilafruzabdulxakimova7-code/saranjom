"""Passkey (WebAuthn): dasturiy autentifikator haqiqiy kalit bilan imzolaydi, server haqiqiy tekshiruv o'tkazadi."""
import base64
import hashlib
import json
import secrets
import struct

import cbor2
import pytest
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from starlette.testclient import TestClient

from app.config import settings
from app.db import get_db
from app.main import app

from .conftest import H, PASSWORD, make_user

ORIGIN, RP_ID = "http://localhost:8000", "localhost"


def b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


class Device:
    """Telefon yoki kompyuter o'rnidagi autentifikator."""

    def __init__(self, origin=ORIGIN, rp_id=RP_ID, verified=True):
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.credential_id = secrets.token_bytes(32)
        self.origin, self.rp_id, self.verified = origin, rp_id, verified
        self.counter = 0
        self.user_handle = None

    def _auth_data(self, extra=b"", attested=False):
        flags = 0x01 | (0x04 if self.verified else 0) | (0x40 if attested else 0)
        return hashlib.sha256(self.rp_id.encode()).digest() + bytes([flags]) + struct.pack(">I", self.counter) + extra

    def _client_data(self, kind, challenge):
        return json.dumps({"type": kind, "challenge": challenge, "origin": self.origin, "crossOrigin": False}).encode()

    def create(self, options):
        self.user_handle = options["user"]["id"]
        point = self.key.public_key().public_numbers()
        cose = cbor2.dumps({1: 2, 3: -7, -1: 1, -2: point.x.to_bytes(32, "big"), -3: point.y.to_bytes(32, "big")})
        attested = b"\x00" * 16 + struct.pack(">H", len(self.credential_id)) + self.credential_id + cose
        attestation = cbor2.dumps({"fmt": "none", "attStmt": {}, "authData": self._auth_data(attested, attested=True)})
        return {"id": b64(self.credential_id), "rawId": b64(self.credential_id), "type": "public-key",
                "response": {"clientDataJSON": b64(self._client_data("webauthn.create", options["challenge"])),
                             "attestationObject": b64(attestation), "transports": ["internal"]}}

    def get(self, options):
        self.counter += 1
        auth_data = self._auth_data()
        client_data = self._client_data("webauthn.get", options["challenge"])
        signature = self.key.sign(auth_data + hashlib.sha256(client_data).digest(), ec.ECDSA(hashes.SHA256()))
        return {"id": b64(self.credential_id), "rawId": b64(self.credential_id), "type": "public-key",
                "response": {"clientDataJSON": b64(client_data), "authenticatorData": b64(auth_data),
                             "signature": b64(signature), "userHandle": self.user_handle}}


def start_registration(client, password=PASSWORD):
    return client.post("/api/account/passkeys/options", headers=H, json={"password": password})


def add_passkey(client, device=None, name="Telefonim"):
    device = device or Device()
    start = start_registration(client).json()
    r = client.post("/api/account/passkeys", headers=H, json={"challenge_id": start["challenge_id"], "credential": device.create(start["options"]), "name": name})
    return r, device


def sign_in(device, client=None, **extra):
    client = client or TestClient(app)
    start = client.post("/api/auth/passkey/options", headers=H, json={}).json()
    body = {"challenge_id": start["challenge_id"], "credential": device.get(start["options"]), **extra}
    return client, client.post("/api/auth/passkey/verify", headers=H, json=body), body


def passkeys(client):
    return client.get("/api/account/passkeys").json()["items"]


# ---------------- Qo'shish ----------------
def test_adding_a_passkey_and_signing_in_with_it():
    client, u = make_user()
    r, device = add_passkey(client)
    assert r.status_code == 201, r.text
    [item] = passkeys(client)
    assert item["name"] == "Telefonim" and item["last_used_at"] is None and "public_key" not in item
    fresh, login, _ = sign_in(device)
    assert login.status_code == 200, login.text
    assert login.json()["user"]["id"] == u["id"] and fresh.get("/api/auth/me").json()["user"]["id"] == u["id"]
    assert passkeys(client)[0]["last_used_at"]


def test_adding_needs_the_current_password_and_a_session():
    client, _ = make_user()
    assert start_registration(client, "Boshqa-Parol-2026").status_code == 403
    assert TestClient(app).post("/api/account/passkeys/options", headers=H, json={"password": PASSWORD}).status_code == 401
    options = start_registration(client).json()["options"]
    assert options["rp"]["id"] == RP_ID and options["authenticatorSelection"]["userVerification"] == "required"
    assert options["authenticatorSelection"]["residentKey"] == "required"


def test_challenge_is_single_use_and_belongs_to_its_user():
    client, _ = make_user()
    other, _ = make_user()
    start = start_registration(client).json()
    body = {"challenge_id": start["challenge_id"], "credential": Device().create(start["options"]), "name": "x"}
    assert other.post("/api/account/passkeys", headers=H, json=body).status_code == 400
    start = start_registration(client).json()
    body = {"challenge_id": start["challenge_id"], "credential": Device().create(start["options"]), "name": "x"}
    assert client.post("/api/account/passkeys", headers=H, json=body).status_code == 201
    assert client.post("/api/account/passkeys", headers=H, json=body).status_code == 400


@pytest.mark.parametrize("device", [Device(origin="https://evil.example"), Device(rp_id="evil.example"), Device(verified=False)],
                         ids=["another site", "another rp", "no biometric or PIN"])
def test_bad_registrations_are_refused(device):
    client, _ = make_user()
    r, _ = add_passkey(client, device)
    assert r.status_code == 400 and passkeys(client) == []


# ---------------- Kirish ----------------
def test_a_signed_answer_cannot_be_replayed():
    client, _ = make_user()
    _, device = add_passkey(client)
    _, first, body = sign_in(device)
    assert first.status_code == 200
    assert TestClient(app).post("/api/auth/passkey/verify", headers=H, json=body).status_code == 401


def test_forged_signature_unknown_device_and_wrong_site_are_refused():
    client, _ = make_user()
    _, device = add_passkey(client)
    thief = Device()
    thief.credential_id, thief.user_handle = device.credential_id, device.user_handle
    assert sign_in(thief)[1].status_code == 401                       # boshqa kalit bilan imzo
    assert sign_in(Device())[1].status_code == 401                    # ro'yxatda yo'q qurilma
    device.origin = "https://evil.example"
    assert sign_in(device)[1].status_code == 401


def test_a_copied_authenticator_is_noticed_by_its_counter():
    client, _ = make_user()
    _, device = add_passkey(client)
    assert sign_in(device)[1].status_code == 200
    device.counter = 0                                                # nusxa eski hisoblagich bilan keladi
    assert sign_in(device)[1].status_code == 401


def test_blocked_and_removed_passkeys_do_not_sign_in():
    client, u = make_user()
    _, device = add_passkey(client)
    with get_db() as db:
        db.execute("UPDATE users SET is_active = 0 WHERE id = ?", (u["id"],))
    assert sign_in(device)[1].status_code == 403
    with get_db() as db:
        db.execute("UPDATE users SET is_active = 1 WHERE id = ?", (u["id"],))
    client, _ = TestClient(app), None
    client.post("/api/auth/login", headers=H, json={"login": u["email"], "password": PASSWORD})
    other, _ = make_user()
    pid = passkeys(client)[0]["id"]
    assert other.delete(f"/api/account/passkeys/{pid}", headers=H).status_code == 404
    assert client.delete(f"/api/account/passkeys/{pid}", headers=H).status_code == 200
    assert sign_in(device)[1].status_code == 401


def test_passkey_login_honours_remember_me():
    client, _ = make_user()
    _, device = add_passkey(client)
    cookie = next(h for h in sign_in(device, remember=False)[1].headers.get_list("set-cookie") if h.startswith(settings.COOKIE_NAME))
    assert "max-age" not in cookie.lower()


def test_resetting_the_password_and_deleting_the_account_remove_passkeys():
    client, u = make_user()
    _, device = add_passkey(client)
    code = TestClient(app).post("/api/auth/forgot", headers=H, json={"email": u["email"]}).json()["dev_code"]
    reset = TestClient(app).post("/api/auth/reset", headers=H, json={"email": u["email"], "code": code, "password": "Tiklangan-Parol-7"})
    assert reset.status_code == 200 and sign_in(device)[1].status_code == 401

    client, u = make_user()
    _, device = add_passkey(client)
    assert client.post("/api/account/delete", headers=H, json={"password": PASSWORD}).status_code == 200
    with get_db() as db:
        assert db.execute("SELECT COUNT(*) FROM passkeys WHERE user_id = ?", (u["id"],)).fetchone()[0] == 0


# ---------------- Qaysi manzilda ishlaydi ----------------
def test_production_uses_only_the_configured_address(monkeypatch):
    client, _ = make_user()
    monkeypatch.setattr(settings, "ENV", "production")
    monkeypatch.setattr(settings, "PUBLIC_URL", "https://saranjom.example")
    r = client.post("/api/account/passkeys/options", headers={**H, "Origin": "http://localhost:9999"}, json={"password": PASSWORD})
    assert r.json()["options"]["rp"]["id"] == "saranjom.example"
    monkeypatch.setattr(settings, "PUBLIC_URL", "http://saranjom.example")      # HTTPS bo'lmasa passkey ishlamaydi
    assert start_registration(client).status_code == 503


def test_local_development_accepts_any_localhost_port():
    client, _ = make_user()
    start = client.post("/api/account/passkeys/options", headers={**H, "Origin": "http://localhost:8765"}, json={"password": PASSWORD}).json()
    device = Device(origin="http://localhost:8765")
    r = client.post("/api/account/passkeys", headers={**H, "Origin": "http://localhost:8765"},
                    json={"challenge_id": start["challenge_id"], "credential": device.create(start["options"]), "name": "lokal"})
    assert r.status_code == 201, r.text


def test_rubbish_is_answered_politely():
    client, _ = make_user()
    start = start_registration(client).json()
    r = client.post("/api/account/passkeys", headers=H, json={"challenge_id": start["challenge_id"], "credential": {"id": "x"}, "name": "x"})
    assert r.status_code == 400
    start = TestClient(app).post("/api/auth/passkey/options", headers=H, json={}).json()
    r = TestClient(app).post("/api/auth/passkey/verify", headers=H, json={"challenge_id": start["challenge_id"], "credential": {"response": 5}})
    assert r.status_code == 401
