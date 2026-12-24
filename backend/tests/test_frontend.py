"""Frontend tekshiruvlari: barcha t('...') matnlarining ruscha tarjimasi bor, barcha fayllar mavjud, importlar to'g'ri."""
import json

import pytest
import re
from pathlib import Path

JS = Path(__file__).resolve().parents[2] / "frontend" / "js"
LIT = re.compile(r"""\bt\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`([^`]*)`)""")


def _dictionary(code: str) -> dict:
    src = (JS / f"i18n-{code}.js").read_text(encoding="utf-8")
    return json.loads(src[src.index("{"): src.rindex("}") + 1])


@pytest.mark.parametrize("code", ["ru", "en"])
def test_every_t_literal_is_translated(code):
    ru = _dictionary(code)
    missing = set()
    for f in JS.glob("*.js"):
        if f.name.startswith("i18n-"):
            continue
        for m in LIT.finditer(f.read_text(encoding="utf-8")):
            key = (m.group(1) or m.group(2) or m.group(3)).replace("\\'", "'").replace('\\"', '"')
            if key not in ru and key != "O'zbekcha matn {n}":
                missing.add(key)
    assert not missing, sorted(missing)


def test_js_imports_resolve():
    for f in JS.glob("*.js"):
        for m in re.finditer(r"from '\./([\w-]+\.js)'", f.read_text(encoding="utf-8")):
            assert (JS / m.group(1)).exists(), f"{f.name} -> {m.group(1)}"


def test_shell_files_present():
    root = JS.parent
    for p in ("index.html", "css/styles.css", "manifest.webmanifest", "sw.js", "icons/icon-192.png", "icons/icon-512.png"):
        assert (root / p).exists(), p


# ---------- Bo'limlar kerak bo'lganda yuklanadi (mehmon admin kodini yuklab olmaydi) ----------
INDEX = (JS.parent / "index.html").read_text(encoding="utf-8")
STATIC_IMPORT = re.compile(r"from '\./([\w-]+)\.js'")


def _static_deps(name: str) -> set[str]:
    return set(STATIC_IMPORT.findall((JS / f"{name}.js").read_text(encoding="utf-8")))


def _closure(names) -> set[str]:
    seen, todo = set(), list(names)
    while todo:
        n = todo.pop()
        if n not in seen:
            seen.add(n)
            todo += _static_deps(n)
    return seen


def _sections() -> dict[str, list[str]]:
    early = (JS / "early.js").read_text(encoding="utf-8")
    block = re.search(r"window\.sjSections = \{(.*?)\n  \};", early, re.S).group(1)
    return {m.group(1): re.findall(r"'([\w-]+)'", m.group(2)) for m in re.finditer(r"(\w+): \[([^\]]*)\]", block)}


EAGER = _closure(["app"])


def test_dictionaries_are_never_imported_statically():
    for f in JS.glob("*.js"):
        assert not re.search(r"from '\./i18n-", f.read_text(encoding="utf-8")), f.name      # faqat tanlangan til dynamic import bilan keladi


def test_every_section_lists_its_whole_import_chain():
    for key, files in _sections().items():
        missing = _closure(files) - EAGER - set(files)
        assert not missing, f"{key}: {sorted(missing)} ro'yxatga qo'shilmagan (zanjir bo'lib sekin yuklanadi)"


def test_every_route_is_served_by_the_section_that_loads_it():
    sections = _sections()
    for f in JS.glob("views-*.js"):
        name = f.stem
        paths = re.findall(r"path: '(/[^']*)'", f.read_text(encoding="utf-8"))
        for p in paths:
            if name in EAGER:
                continue
            key = p.split("/")[1]
            assert name in sections.get(key, []), f"{p} ({name}) hech qaysi bo'limda yuklanmaydi"


def test_first_paint_preloads_exactly_the_eager_modules():
    hinted = set(re.findall(r'rel="modulepreload" href="/js/([\w-]+)\.js"', INDEX))
    assert hinted == EAGER - {"app"}, (sorted(hinted - EAGER), sorted(EAGER - hinted - {"app"}))
    assert not any(n.startswith("i18n-") or n.startswith("views-admin") for n in hinted)


def test_early_requests_exist_and_are_read_by_the_api_helper():
    early = (JS / "early.js").read_text(encoding="utf-8")
    assert "/api/auth/me" in early and "/api/catalog" in early
    assert "sjEarly" in (JS / "core.js").read_text(encoding="utf-8")
    assert INDEX.index("/js/early.js") < INDEX.index('rel="stylesheet"')                    # sahifa chizilishidan oldin boshlanadi


def test_app_reads_the_same_section_table_early_js_preloads():
    assert "const SECTIONS = window.sjSections;" in (JS / "app.js").read_text(encoding="utf-8")
    assert "sjRole" in (JS / "core.js").read_text(encoding="utf-8")                    # rol ishorasi shu yerda yoziladi
