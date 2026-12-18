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
