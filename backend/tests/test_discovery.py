"""Qidiruv tizimlari va ijtimoiy tarmoqlar uchun: robots.txt, sitemap.xml, Open Graph (absolyut manzillar bilan)."""
import re

from starlette.testclient import TestClient

from app.config import settings
from app.main import app


import pytest


@pytest.fixture(autouse=True)
def _no_public_url(monkeypatch):
    monkeypatch.setattr(settings, "PUBLIC_URL", "")           # manzil so'rovning o'zidan olinadi


def client():
    return TestClient(app, base_url="https://saranjom.example")


def test_robots_hides_the_api_and_points_to_the_sitemap():
    r = client().get("/robots.txt")
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/plain")
    assert "Disallow: /api/" in r.text and "Allow: /" in r.text
    assert "Sitemap: https://saranjom.example/sitemap.xml" in r.text


def test_sitemap_lists_only_real_pages():
    """Ilova hash-marshrutli bitta sahifa: bosh sahifa bor, `/uz` kabi manzillar esa yo'naltiradi (302), shuning uchun kiritilmaydi."""
    r = client().get("/sitemap.xml")
    assert r.status_code == 200 and "xml" in r.headers["content-type"]
    assert re.findall(r"<loc>([^<]+)</loc>", r.text) == ["https://saranjom.example/"]


def test_a_forged_host_header_cannot_inject_markup(monkeypatch):
    monkeypatch.setattr(settings, "PUBLIC_URL", "")
    r = TestClient(app).get("/", headers={"host": 'x"><script>alert(1)</script>'})
    assert "<script>alert" not in r.text and "http://localhost/img/og.jpg" in r.text


def test_home_page_carries_absolute_open_graph_tags():
    r = client().get("/")
    assert r.status_code == 200
    html = r.text
    assert '<meta property="og:image" content="https://saranjom.example/img/og.jpg">' in html
    assert '<meta property="og:url" content="https://saranjom.example/">' in html
    assert 'name="twitter:card" content="summary_large_image"' in html
    assert '<link rel="canonical" href="https://saranjom.example/">' in html
    assert "__ORIGIN__" not in html


def test_public_url_wins_over_the_request_host(monkeypatch):
    monkeypatch.setattr(settings, "PUBLIC_URL", "https://www.saranjom.uz/")
    html = client().get("/").text
    assert 'content="https://www.saranjom.uz/img/og.jpg"' in html and "saranjom.example" not in html


def test_unknown_page_still_gets_the_app_with_tags():
    r = client().get("/some/deep/link")
    assert r.status_code == 200 and "og:image" in r.text and "__ORIGIN__" not in r.text


def test_the_sharing_image_exists():
    from pathlib import Path
    img = Path(settings.STATIC_DIR) / "img" / "og.jpg"
    assert img.exists() and img.read_bytes()[:3] == b"\xff\xd8\xff" and img.stat().st_size < 200_000
