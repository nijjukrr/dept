"""Extract the portrait on each marksheet page for the local site preview."""

from pathlib import Path
from io import BytesIO
import re

import pymupdf
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "MARKS" / "104_18_36.pdf"
OUTPUT = ROOT / "frontend" / "public" / "student-photos"


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    document = pymupdf.open(SOURCE)
    saved = set()
    for page_number, page in enumerate(document, start=1):
        text = page.get_text()
        matches = re.findall(r"714025104\d{3}", text)
        portraits = [
            block for block in page.get_text("dict")["blocks"]
            if block["type"] == 1 and block["bbox"][0] > 490 and block["bbox"][1] < 210
        ]
        if len(matches) != 1 or len(portraits) != 1:
            raise ValueError(f"Cannot match portrait on page {page_number}")
        registration = matches[0]
        if registration in saved:
            raise ValueError(f"Duplicate registration number: {registration}")
        with Image.open(BytesIO(portraits[0]["image"])) as image:
            image.convert("RGB").save(OUTPUT / f"{registration}.jpg", quality=90)
        saved.add(registration)
    print(f"Extracted {len(saved)} student portraits")


if __name__ == "__main__":
    main()
