"""Шрифты письменностей D&D для страниц языков: скачать у Pixel Sagas, перевести в TTF, сложить в public.

    python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools
    /tmp/ft/bin/python scripts/fonts/build_script_fonts.py

Шрифты Нила Дэвидсона (Pixel Sagas) распространяются под SIL Open Font License 1.1 (без Reserved Font Name):
их можно раздавать и изменять, если рядом лежит текст лицензии. Поэтому каждый шрифт раздаётся zip-архивом:
TTF (переведены из OTF без изменения контуров по смыслу — кубические кривые аппроксимированы квадратичными),
OFL.txt и Readme.txt автора, плюс CONVERTED.txt о конвертации. Для отрисовки на сайте берётся обычное
начертание TTF (public/fonts/scripts/<id>/<Family>.ttf).

Результат: public/fonts/scripts/<id>/{*.ttf, OFL.txt, Readme.txt, CONVERTED.txt, <Family>-TTF.zip}.
"""

from __future__ import annotations

import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, newTable

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "fonts" / "scripts"
CHARS = ROOT / "src" / "languages" / "fontChars.json"
# какие символы проверять: латиница (в неё транслитерируется русский текст), цифры, препинание
PROBE = "abcdefghijklmnopqrstuvwxyz0123456789.,!?:;-'\"()"
BASE = "https://www.pixelsagas.com/wp-content/uploads/"

# id → (семейство, путь архива на pixelsagas.com). id совпадает с полем script/fonts у языков.
FONTS: dict[str, tuple[str, str]] = {
    "thorass": ("Thorass", "2014/08/PS_Thorass.zip"),
    "olde-thorass": ("Olde Thorass", "2014/08/PS_Olde_Thorass.zip"),
    "dethek": ("Dethek", "2014/08/PS_Dethek.zip"),
    "olde-dethek": ("Olde Dethek", "2014/09/PS_Olde_Dethek.zip"),
    "davek": ("Davek", "2014/08/PS_Davek.zip"),
    "espruar": ("Espruar", "2014/08/PS_Espruar.zip"),
    "olde-espruar": ("Olde Espruar", "2014/08/PS_Olde_Espruar.zip"),
    "rellanic": ("Rellanic", "2014/08/PS_Rellanic.zip"),
    "high-drowic": ("High Drowic", "2014/08/PS_High_Drowic.zip"),
    "iokharic": ("Iokharic", "2014/08/PS_Iokharic.zip"),
    "barazhad": ("Barazhad", "2014/08/PS_Barazhad.zip"),
    "celestial": ("Celestial", "2014/08/PS_Celestial.zip"),
}

CONVERTED = """{family} — TrueType

Converted from the original OpenType (CFF) files by Neale Davidson / Pixel Sagas
(https://www.pixelsagas.com) for download from Vantage. Outlines were converted from cubic to
quadratic curves (fontTools cu2qu, max error 1 unit); glyphs, metrics and names are unchanged.

The font remains licensed under the SIL Open Font License 1.1 — see OFL.txt.
Шрифт переведён из OTF в TTF без изменения начертаний и распространяется по лицензии SIL OFL 1.1 (OFL.txt).
"""


def otf_to_ttf(data: bytes) -> bytes:
    font = TTFont(io.BytesIO(data))
    if "CFF " not in font:
        out = io.BytesIO()
        font.save(out)
        return out.getvalue()
    glyph_set = font.getGlyphSet()
    glyf = newTable("glyf")
    glyf.glyphOrder = font.getGlyphOrder()
    glyf.glyphs = {}
    for name in glyf.glyphOrder:
        pen = TTGlyphPen(glyph_set)
        glyph_set[name].draw(Cu2QuPen(pen, max_err=1.0, reverse_direction=True))
        glyf.glyphs[name] = pen.glyph()
    font["glyf"] = glyf
    font["loca"] = newTable("loca")
    del font["CFF "]
    if "VORG" in font:
        del font["VORG"]
    font["maxp"].tableVersion = 0x00010000
    for attr in ("maxZones", "maxTwilightPoints", "maxStorage", "maxFunctionDefs", "maxInstructionDefs",
                 "maxStackElements", "maxSizeOfInstructions", "maxComponentElements"):
        setattr(font["maxp"], attr, 0)
    font["maxp"].maxZones = 1
    font["head"].glyphDataFormat = 0
    font["post"].formatType = 2.0
    font["post"].extraNames = []
    font["post"].mapping = {}
    font["post"].glyphOrder = None
    font.sfntVersion = "\x00\x01\x00\x00"
    out = io.BytesIO()
    font.save(out)
    return out.getvalue()


def real_chars(ttf: bytes) -> str:
    """Символы, у которых в шрифте есть знак. Pixel Sagas рисует вместо отсутствующих квадрат 1500×1500."""
    font = TTFont(io.BytesIO(ttf))
    cmap = font.getBestCmap()
    glyphs = font.getGlyphSet()
    out = ""
    for ch in PROBE:
        name = cmap.get(ord(ch))
        if not name:
            continue
        bounds, rec = BoundsPen(glyphs), RecordingPen()
        glyphs[name].draw(bounds)
        glyphs[name].draw(rec)
        if bounds.bounds is None or (bounds.bounds == (0, 0, 1500, 1500) and len(rec.value) == 20):
            continue
        out += ch
    return out


def build(font_id: str, family: str, path: str) -> str:
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        src = zipfile.ZipFile(io.BytesIO(r.read()))
    target = OUT / font_id
    target.mkdir(parents=True, exist_ok=True)
    files: dict[str, bytes] = {}
    for info in src.infolist():
        name = Path(info.filename).name
        if name.lower().endswith(".otf"):
            files[name[:-4] + ".ttf"] = otf_to_ttf(src.read(info))
        elif name in ("OFL.txt", "Readme.txt"):
            files[name] = src.read(info)
    if "OFL.txt" not in files:
        raise SystemExit(f"{family}: в архиве нет OFL.txt — раздавать нельзя")
    files["CONVERTED.txt"] = CONVERTED.format(family=family).encode()
    for name, data in files.items():
        (target / name).write_bytes(data)
    pack = io.BytesIO()
    with zipfile.ZipFile(pack, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in sorted(files.items()):
            z.writestr(f"{family}/{name}", data)
    (target / f"{family.replace(' ', '-')}-TTF.zip").write_bytes(pack.getvalue())
    print(f"{font_id:13} {family:13} {', '.join(sorted(n for n in files if n.endswith('.ttf')))}")
    return real_chars(files[f"{family}.ttf"])


def main() -> None:
    only = set(sys.argv[1:])
    chars = json.loads(CHARS.read_text()) if CHARS.exists() else {}
    for font_id, (family, path) in FONTS.items():
        if not only or font_id in only:
            chars[font_id] = build(font_id, family, path)
    CHARS.write_text(json.dumps(chars, ensure_ascii=False, indent=2, sort_keys=True) + "\n")


if __name__ == "__main__":
    main()
