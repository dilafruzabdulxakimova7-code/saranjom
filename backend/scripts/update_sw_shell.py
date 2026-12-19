"""Service worker'dagi SHELL ro'yxatini frontend fayllariga moslab yangilaydi (yangi JS/CSS qo'shilganda ishga tushiring).

    python -m scripts.update_sw_shell
"""
import glob
import os
import re
from pathlib import Path

FRONT = Path(__file__).resolve().parents[2] / "frontend"


def main() -> None:
    js = sorted(f"/js/{os.path.basename(f)}" for f in glob.glob(str(FRONT / "js" / "*.js")))
    css = sorted(f"/css/{os.path.basename(f)}" for f in glob.glob(str(FRONT / "css" / "*.css")))
    shell = ["/", "/index.html", "/offline.html", "/manifest.webmanifest", *css, *js, "/icons/logo.svg", "/icons/icon.svg", "/icons/icon-192.png", "/icons/icon-512.png"]
    sw = (FRONT / "sw.js").read_text(encoding="utf-8")
    block = "const SHELL = [\n" + ",\n".join(f"  '{p}'" for p in shell) + "\n];"
    sw = re.sub(r"const SHELL = \[.*?\];", block, sw, count=1, flags=re.S)
    (FRONT / "sw.js").write_text(sw, encoding="utf-8", newline="\n")
    print(len(shell), "fayl SHELL ro'yxatida")


if __name__ == "__main__":
    main()
