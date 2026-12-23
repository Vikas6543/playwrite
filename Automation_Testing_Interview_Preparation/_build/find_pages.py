"""Locate the PDF page of each heading so the table of contents can show real page numbers.

Usage: python find_pages.py <pdf> <headings.json>   -> prints JSON list of page numbers (1-based, or null)
"""
import json
import re
import sys

import pypdfium2 as pdfium


def norm(s: str) -> str:
    return re.sub(r"[^0-9a-z]", "", s.lower())


def main() -> None:
    pdf = pdfium.PdfDocument(sys.argv[1])
    with open(sys.argv[2], encoding="utf-8") as f:
        headings = json.load(f)
    pages = [norm(pdf[i].get_textpage().get_text_range()) for i in range(len(pdf))]

    start = 0
    for i, txt in enumerate(pages):
        if "bodystartmarker" in txt:
            start = i
            break

    result = []
    cur = start
    for h in headings:
        key = norm(h)[:60]
        found = None
        for p in range(cur, len(pages)):
            if key and key in pages[p]:
                found = p
                break
        if found is None:
            result.append(None)
        else:
            result.append(found + 1)
            cur = found
    print(json.dumps({"pages": result, "total": len(pdf)}))


if __name__ == "__main__":
    main()
