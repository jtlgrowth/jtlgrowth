#!/usr/bin/env python3
"""Writes glyphs.json: the letter outlines build.py draws the profile SVGs with.

GitHub shows an SVG as an image, so it cannot load a web font. Every word is drawn
as paths instead, and every device shows the same letters.

Face: TeX Gyre Heros Bold 2.004 (GUST e-foundry), a free Helvetica design under the
GUST Font License (FONT-LICENSE.txt). Only run this to change the face or add
characters; build.py itself stays stdlib only.

  pip install fonttools
  python3 .github/profile/glyphs.py path/to/texgyreheros-bold.otf   (ctan.org/pkg/tex-gyre-heros)
"""
import json
import pathlib
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

CHARS = [chr(n) for n in range(32, 127)]


def kerning(font, names):
    """GPOS pair adjustments of the `kern` feature, for the characters we keep."""
    out = {}
    if "GPOS" not in font:
        return out
    table = font["GPOS"].table
    lookups = sorted({i for f in table.FeatureList.FeatureRecord if f.FeatureTag == "kern"
                      for i in f.Feature.LookupListIndex})
    for i in lookups:
        lookup = table.LookupList.Lookup[i]
        done = set()  # within one lookup the first matching subtable wins
        for st in lookup.SubTable:
            if lookup.LookupType == 9:
                st = st.ExtSubTable
            if st.LookupType != 2:
                continue
            for a, left in names.items():
                if left not in st.Coverage.glyphs:
                    continue
                for b, right in names.items():
                    if (a, b) in done:
                        continue
                    if st.Format == 1:
                        pairs = st.PairSet[st.Coverage.glyphs.index(left)].PairValueRecord
                        rec = next((p for p in pairs if p.SecondGlyph == right), None)
                        if rec is None:
                            continue
                    else:
                        c1 = st.ClassDef1.classDefs.get(left, 0)
                        c2 = st.ClassDef2.classDefs.get(right, 0)
                        rec = st.Class1Record[c1].Class2Record[c2]
                    done.add((a, b))
                    v = getattr(rec.Value1, "XAdvance", 0) if rec.Value1 else 0
                    if v:
                        out[a + b] = out.get(a + b, 0) + v
    return out


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    font = TTFont(sys.argv[1])
    cmap, glyphs = font.getBestCmap(), font.getGlyphSet()
    missing = [c for c in CHARS if ord(c) not in cmap]
    if missing:
        raise SystemExit(f"the face has no glyph for {missing}")
    names = {c: cmap[ord(c)] for c in CHARS}
    out = {}
    for c, name in names.items():
        pen = SVGPathPen(glyphs, ntos=lambda n: f"{n:g}")
        glyphs[name].draw(pen)
        out[c] = [glyphs[name].width, pen.getCommands()]
    data = {
        "source": "Outlines converted to SVG paths from TeX Gyre Heros Bold 2.004, printable ASCII only. "
                  "Not the font itself. License: FONT-LICENSE.txt. Original: https://ctan.org/pkg/tex-gyre-heros",
        "upm": font["head"].unitsPerEm,
        "glyphs": out,
        "kern": kerning(font, names),
    }
    dest = pathlib.Path(__file__).resolve().parent / "glyphs.json"
    dest.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"wrote {dest}: {len(out)} glyphs, {len(data['kern'])} kerning pairs, {dest.stat().st_size} bytes")


if __name__ == "__main__":
    main()
