#!/usr/bin/env python3
"""Build CleanMD Edge + Firefox zips and PNG icons. Stdlib only, zero cost."""
import json, struct, zipfile, zlib
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
ICONS = ROOT / "icons"
SIZES = [16, 32, 48, 128]

def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

def icon_png(size):
    rows = []
    for y in range(size):
        row = bytearray(b"\x00")
        for x in range(size):
            u, v = x / size, y / size
            r = 0.18
            dx = max(r - u, u - (1 - r), 0); dy = max(r - v, v - (1 - r), 0)
            inside = (dx * dx + dy * dy) <= r * r
            m = (0.24 < u < 0.34 and 0.26 < v < 0.74) or (0.66 < u < 0.76 and 0.26 < v < 0.74)
            m = m or (0.30 < u < 0.52 and abs(v - (0.26 + (u - 0.30) * 1.4)) < 0.055)
            m = m or (0.48 < u < 0.70 and abs(v - (0.57 - (u - 0.48) * 1.4)) < 0.055)
            if not inside:
                row += bytes((0, 0, 0, 0))
            elif m:
                row += bytes((255, 255, 255, 255))
            else:
                row += bytes((13, 148, 136, 255))
        rows.append(bytes(row))
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) + chunk(b"IEND", b""))

def build(browser):
    DIST.mkdir(exist_ok=True); ICONS.mkdir(exist_ok=True)
    icons = {}
    for s in SIZES:
        data = icon_png(s); icons[s] = data
        (ICONS / f"icon-{s}.png").write_bytes(data)
    manifest = json.loads((SRC / f"manifest.{browser}.json").read_text())
    out = DIST / f"cleanmd-{browser}.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", json.dumps(manifest, indent=2))
        for name in ["popup.html", "popup.css", "popup.js", "background.js", "config.js"]:
            z.write(SRC / name, name)
        for s, data in icons.items():
            z.writestr(f"icons/icon-{s}.png", data)
    print(out, out.stat().st_size)

if __name__ == "__main__":
    build("edge"); build("firefox")
