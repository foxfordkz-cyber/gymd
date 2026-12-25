"""Makes grey pictures of the test photos of ZXing for tools/barcodeRate.mjs. Needs Pillow.

    git clone --depth 1 https://github.com/zxing/zxing <folder>
    python tools/barcodePhotos.py <folder>/core/src/test/resources/blackbox <grey>
    node tools/barcodeRate.mjs <grey>
"""

import json
import re
import sys
from pathlib import Path

from PIL import Image

source, target = Path(sys.argv[1]), Path(sys.argv[2])
target.mkdir(parents=True, exist_ok=True)
rows = []
for photo in sorted(source.glob("*/*")):
    label = photo.with_suffix(".txt")
    # The codes of food packages. The photo gets no longer than the picture that src/packReader.js reads.
    if not re.match(r"(ean13|ean8|upca|itf)-\d", photo.parent.name) or not label.exists():
        continue
    if photo.suffix.lower() not in {".jpg", ".png", ".gif"}:
        continue
    picture = Image.open(photo).convert("L")
    scale = min(1, 1280 / max(picture.size))
    picture = picture.resize((round(picture.width * scale), round(picture.height * scale)))
    raw = f"{len(rows)}.raw"
    (target / raw).write_bytes(picture.tobytes())
    code = label.read_text(encoding="utf-8").strip()
    rows.append(
        {"photo": f"{photo.parent.name}/{photo.name}", "raw": raw, "size": picture.size, "code": code}
    )
(target / "list.json").write_text(json.dumps(rows), encoding="utf-8")
print(len(rows), "photos")
