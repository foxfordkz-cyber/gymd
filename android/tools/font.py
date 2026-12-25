"""Makes res/font/plate.ttf: the condensed headings of Gymd with only the letters that the app shows.

    python android/tools/font.py    (needs `pip install fonttools` and `npm ci`)

Fira Sans Extra Condensed is one of the two heading fonts of the site and the one that has the Kazakh
letters. Licence: public/FiraSans-OFL.txt, a copy of it travels inside the app.
"""

import os
import tempfile
from pathlib import Path

from fontTools import merge, subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
FILES = ROOT / "node_modules/@fontsource/fira-sans-extra-condensed/files"
OUT = ROOT / "android/app/src/main/res/font/plate.ttf"
LETTERS = (
    "".join(map(chr, range(0x20, 0x7F)))
    + "".join(map(chr, range(0x410, 0x450)))
    + "ЁёӘәҒғҚқҢңӨөҰұҮүҺһІі«»—–…·\u00a0\u202f"
)

with tempfile.TemporaryDirectory() as folder:
    parts = []
    for part in ("latin", "cyrillic", "cyrillic-ext"):
        font = TTFont(FILES / f"fira-sans-extra-condensed-{part}-700-normal.woff")
        # The parts overlap in a few signs, the first one that has a sign keeps it.
        have = set(font.getBestCmap())
        wanted = {ord(c) for c in LETTERS} & have - {c for _, taken in parts for c in taken}
        options = subset.Options(layout_features=["kern"], hinting=False, notdef_outline=True)
        cut = subset.Subsetter(options)
        cut.populate(unicodes=wanted)
        cut.subset(font)
        font.flavor = None
        path = os.path.join(folder, part + ".ttf")
        font.save(path)
        parts.append((path, wanted))
    whole = merge.Merger().merge([path for path, _ in parts])
    missing = {ord(c) for c in LETTERS} - set(whole.getBestCmap())
    # Android draws a missing space of this kind like any other space.
    assert missing <= {0x202F}, sorted(map(hex, missing))
    whole.save(OUT)
print(OUT.relative_to(ROOT), OUT.stat().st_size, "bytes")
