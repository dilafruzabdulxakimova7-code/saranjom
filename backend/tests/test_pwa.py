"""PWA: o'rnatiladigan manifest, to'liq ishlaydigan offlayn qobiq, shaxsiy ma'lumot keshlanmaydi."""
import json
import re
import struct
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2] / "frontend"
MANIFEST = json.loads((ROOT / "manifest.webmanifest").read_text(encoding="utf-8"))
SW = (ROOT / "sw.js").read_text(encoding="utf-8")


def png_size(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", path
    return struct.unpack(">II", data[16:24])


def test_manifest_has_what_installation_needs():
    for key in ("name", "short_name", "start_url", "scope", "display", "icons", "theme_color", "background_color", "id", "lang"):
        assert MANIFEST.get(key), key
    assert MANIFEST["display"] == "standalone" and MANIFEST["start_url"].startswith("/")
    assert len(MANIFEST["short_name"]) <= 12 and MANIFEST["shortcuts"]


def test_icons_exist_with_the_declared_sizes_and_a_maskable_one():
    purposes = set()
    for icon in MANIFEST["icons"]:
        if icon["sizes"] == "any":                 # SVG
            assert (ROOT / icon["src"].lstrip("/")).exists()
            continue
        w, h = map(int, icon["sizes"].split("x"))
        assert png_size(ROOT / icon["src"].lstrip("/")) == (w, h), icon
        purposes |= set(icon.get("purpose", "any").split())
    assert {"any", "maskable"} <= purposes and any(i["sizes"] == "512x512" for i in MANIFEST["icons"]) and any(i["sizes"] == "192x192" for i in MANIFEST["icons"])
    assert png_size(ROOT / "icons" / "icon-180.png") == (180, 180)
    for shot in MANIFEST.get("screenshots", []):
        assert (ROOT / shot["src"].lstrip("/")).exists(), shot


def test_theme_colour_matches_the_brand_token():
    css = (ROOT / "css" / "styles.css").read_text(encoding="utf-8")
    primary = re.search(r"--primary:\s*(#[0-9a-fA-F]{6})", css).group(1).lower()
    assert MANIFEST["theme_color"].lower() == primary


def shell_entries() -> list[str]:
    block = re.search(r"const SHELL = \[(.*?)\];", SW, re.S).group(1)
    return re.findall(r"'([^']+)'", block)


def test_shell_lists_existing_files_only():
    for path in shell_entries():
        target = ROOT / (path.lstrip("/") or "index.html")
        assert target.exists(), path


def test_every_script_and_stylesheet_is_precached_so_the_app_starts_offline():
    entries = set(shell_entries())
    for f in (ROOT / "js").glob("*.js"):
        assert f"/js/{f.name}" in entries, f.name
    for f in (ROOT / "css").glob("*.css"):
        assert f"/css/{f.name}" in entries, f.name
    assert "/offline.html" in entries


def test_service_worker_never_touches_private_data():
    assert "/api/" in SW and re.search(r"startsWith\('/api/'\)", SW)          # API so'rovlari to'liq chetlab o'tiladi
    assert "no-store" in SW                                                    # no-store javoblar keshlanmaydi
    assert "booking-photos" not in SW


def test_offline_page_speaks_all_three_languages():
    page = (ROOT / "offline.html").read_text(encoding="utf-8")
    for needle in ("Internet yo'q", "Нет интернета", "No internet"):
        assert needle in page
    assert "<script" not in page.lower()          # skriptsiz ishlaydi (CSP bilan ham)


def test_index_links_the_pwa_pieces():
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    for needle in ('rel="manifest"', 'rel="apple-touch-icon" href="/icons/icon-180.png"', 'name="apple-mobile-web-app-capable"', 'name="theme-color"'):
        assert needle in index, needle


# ---------------- Statik fayllarni berish ----------------
def test_images_have_the_right_type_and_are_cached_but_code_is_always_checked():
    from starlette.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    for path, kind in (("/img/hero-team-960.webp", "image/webp"), ("/img/hero-team-960.avif", "image/avif"), ("/img/shot-wide.jpg", "image/jpeg"), ("/icons/icon-192.png", "image/png")):
        r = c.get(path, headers={"Accept-Encoding": "gzip"})
        assert r.status_code == 200 and r.headers["content-type"].startswith(kind), path
        assert "max-age" in r.headers["cache-control"] and "content-encoding" not in r.headers, path       # siqilgan rasm qayta siqilmaydi
    for path in ("/js/app.js", "/css/styles.css", "/sw.js", "/index.html", "/manifest.webmanifest"):
        r = c.get(path)
        assert r.headers["cache-control"] == "no-cache", path                                              # kod har safar tekshiriladi (ETag)
    assert c.get("/manifest.webmanifest").headers["content-type"].startswith(("application/manifest+json", "application/json"))
    assert c.get("/api/health").headers["cache-control"] == "no-store"
