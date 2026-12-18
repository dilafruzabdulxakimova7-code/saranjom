"""Dizayn tizimi: ikkala mavzuda kontrast (WCAG AA), ranglar faqat tokenlardan, menyuda hamma sahifa bor."""
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2] / "frontend"
CSS = (ROOT / "css" / "styles.css").read_text(encoding="utf-8")
OTHER_CSS = "\n".join(f.read_text(encoding="utf-8") for f in sorted((ROOT / "css").glob("*.css")) if f.name != "styles.css")
THEMES = {"light": r":root\s*\{(.*?)\}", "dark": r':root\[data-theme="dark"\]\s*\{(.*?)\}'}

# (matn rangi, fon, eng kam nisbat). 3 — yirik belgi va chegara uchun (WCAG 1.4.11).
PAIRS = [
    ("text", "bg", 4.5), ("text", "surface", 4.5), ("text", "surface-2", 4.5), ("text-2", "surface", 4.5),
    ("muted", "bg", 4.5), ("muted", "surface", 4.5), ("muted", "surface-2", 4.5),
    ("link", "bg", 4.5), ("link", "surface", 4.5), ("on-primary", "primary", 4.5), ("on-primary", "primary-hover", 4.5),
    ("on-soft", "soft", 4.5), ("on-danger", "danger", 4.5), ("danger-text", "surface", 4.5),
    ("ok-text", "ok-bg", 4.5), ("ok-text", "surface", 4.5), ("warn-text", "warn-bg", 4.5), ("bad-text", "bad-bg", 4.5),
    ("info-text", "info-bg", 4.5), ("accent-text", "accent-bg", 4.5), ("star", "surface", 3), ("field-border", "surface", 3),
    *[("on-banner", f"banner-{role}-{stop}", 4.5) for role in ("customer", "cleaner", "admin") for stop in (1, 2)],
    *[(f"lvl-{k}-fg", f"lvl-{k}-bg", 4.5) for k in ("new", "bronze", "silver", "gold", "diamond")],
]


def tokens(theme: str) -> dict:
    block = re.search(THEMES[theme], CSS, re.S)
    assert block, f"{theme} mavzu tokenlari topilmadi"
    return dict(re.findall(r"--([\w-]+):\s*(#[0-9a-fA-F]{6})\b", block.group(1)))


def _lum(hex_color: str) -> float:
    def channel(v: int) -> float:
        c = v / 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)


@pytest.mark.parametrize("theme", ["light", "dark"])
def test_theme_colors_meet_wcag_aa(theme):
    colors = tokens(theme)
    low = []
    for fg, bg, need in PAIRS:
        assert fg in colors and bg in colors, f"{theme}: --{fg} yoki --{bg} yo'q"
        a, b = sorted((_lum(colors[fg]), _lum(colors[bg])), reverse=True)
        ratio = (a + 0.05) / (b + 0.05)
        if ratio < need:
            low.append(f"{fg} / {bg}: {ratio:.2f} < {need}")
    assert not low, low


def test_both_themes_define_the_same_color_tokens():
    assert set(tokens("light")) == set(tokens("dark"))


def test_components_use_only_tokens_for_color():
    """Qo'lda yozilgan rang qorong'i rejimda buziladi."""
    rest = CSS
    for pattern in THEMES.values():
        rest = re.sub(pattern, "", rest, count=1, flags=re.S)
    rest += OTHER_CSS
    rest = re.sub(r"/\*.*?\*/", "", rest, flags=re.S)
    found = re.findall(r"#[0-9a-fA-F]{3,8}\b(?![\w-]*\s*[{,.:])|rgba?\(", rest)
    assert not found, found


def test_theme_script_loads_before_the_page_is_painted():
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    assert '<script src="/js/theme.js"></script>' in index.split("</head>")[0]
    assert "/js/theme.js" in (ROOT / "sw.js").read_text(encoding="utf-8")


@pytest.mark.parametrize("role", ["customer", "cleaner", "admin"])
def test_every_page_of_a_role_is_in_its_menu(role):
    """Parametrsiz har bir sahifaga menyudan borish mumkin bo'lishi kerak."""
    app_js = (ROOT / "js" / "app.js").read_text(encoding="utf-8")
    views = (ROOT / "js" / f"views-{role}.js").read_text(encoding="utf-8")
    routes = {p for p in re.findall(r"path: '([^']+)'", views) if ":" not in p}
    nav = re.search(r"const NAV = \{(.*?)\n\};", app_js, re.S).group(1)
    more = re.search(r"const MORE = \{(.*?)\n\};|const MORE = \{(.*?)\};\n", app_js, re.S)
    listed = set(re.findall(r"\['(/[^']*)'", nav + (more.group(1) or more.group(2))))
    linked = set(re.findall(r'href="#(/[\w/-]+)"', views))
    assert not routes - listed - linked, sorted(routes - listed - linked)


def test_menu_labels_have_russian():
    """Menyu nomlari t(o'zgaruvchi) orqali chiqadi, shuning uchun literal tekshiruvi ularni ko'rmaydi."""
    app_js = (ROOT / "js" / "app.js").read_text(encoding="utf-8")
    ru = (ROOT / "js" / "i18n-ru.js").read_text(encoding="utf-8")
    block = app_js[app_js.index("const NAV = {"):app_js.index("const TABS")]
    labels = set()
    for entry in re.findall(r"\['/[^\]]*\]", block):
        parts = [a or b for a, b in re.findall(r"'((?:[^'\\]|\\.)*)'|\"([^\"]*)\"", entry)]
        labels.update(parts[2:])
    assert labels, "menyu topilmadi"
    missing = sorted(x for x in labels if f'"{x}":' not in ru)
    assert not missing, missing


def test_document_labels_have_russian():
    src = (ROOT / "js" / "views-shared.js").read_text(encoding="utf-8")
    ru = (ROOT / "js" / "i18n-ru.js").read_text(encoding="utf-8")
    labels = re.findall(r"\w+: '([^']+)'", re.search(r"DOC_LABELS = \{(.*?)\}", src).group(1))
    assert len(labels) == 3 and not [x for x in labels if f'"{x}":' not in ru]
