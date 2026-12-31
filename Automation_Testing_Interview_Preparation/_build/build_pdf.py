"""Build guide PDFs from ../_source/<id>/*.md using only tools already on this PC:
Python (markdown-it-py, pygments, pypdfium2) + Microsoft Edge (headless print to PDF).

Usage:  python build_pdf.py 05        (one guide, by prefix)
        python build_pdf.py           (all guides that have sources)
"""
import html
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import pypdfium2 as pdfium
from markdown_it import MarkdownIt
from markdown_it.token import Token
from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import get_lexer_by_name
from pygments.util import ClassNotFound

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
EDGE = next(p for p in [
    Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
] if p.exists())
DOCS = json.loads((HERE / "docs.json").read_text(encoding="utf-8"))
BASE_CSS = (HERE / "style.css").read_text(encoding="utf-8")
CODE_CSS = HtmlFormatter(style="monokai").get_style_defs(".hl")
LANG_ALIAS = {"ts": "typescript", "js": "javascript", "sh": "bash", "shell": "bash", "yml": "yaml",
              "jenkinsfile": "groovy", "env": "ini", "dotenv": "ini", "gherkin": "cucumber"}
PLAIN = {"", "text", "txt", "console", "output", "plaintext"}
CALLOUTS = {
    "INTERVIEW": ("interview", "Interview Tip"), "TIP": ("tip", "Tip"), "NOTE": ("note", "Note"),
    "WARNING": ("warning", "Warning / Common Mistake"), "OUTDATED": ("outdated", "Outdated vs Modern Approach"),
    "OUTPUT": ("output", "Expected Output"), "FOLLOWUP": ("followup", "Follow-up Questions"),
}


def make_md():
    md = MarkdownIt("commonmark", {"html": True}).enable("table")

    def fence(self, tokens, idx, options, env):
        t = tokens[idx]
        info = (t.info or "").strip().split(" ")[0].lower()
        if info == "mermaid":
            return f'<pre class="mermaid">{html.escape(t.content)}</pre>\n'
        label = f'<span class="lang">{html.escape(info)}</span>' if info else ""
        body = html.escape(t.content)
        if info not in PLAIN:
            try:
                lexer = get_lexer_by_name(LANG_ALIAS.get(info, info))
                body = highlight(t.content, lexer, HtmlFormatter(nowrap=True))
            except ClassNotFound:
                pass
        return f'<pre class="hl">{label}<code>{body}</code></pre>\n'

    md.add_render_rule("fence", fence)
    return md


def number_headings(md, src):
    tokens = md.parse(src)
    toc, c1, c2, c3 = [], 0, 0, 0
    for i, t in enumerate(tokens):
        if t.type != "heading_open":
            continue
        level = int(t.tag[1])
        inline = tokens[i + 1]
        text = re.sub(r"[*`_]", "", inline.content)
        no = None
        if level == 1:
            c1, c2, c3 = c1 + 1, 0, 0
            no = f"{c1}."
        elif level == 2:
            c2, c3 = c2 + 1, 0
            no = f"{c1}.{c2}"
        elif level == 3 and c1:
            c3 += 1
            no = f"{c1}.{c2}.{c3}"
        hid = f"h-{i}"
        t.attrSet("id", hid)
        if no:
            span = Token("html_inline", "", 0)
            span.content = f'<span class="secno">{no}</span>'
            inline.children = [span] + (inline.children or [])
            if level <= 2:
                toc.append({"level": level, "no": no, "text": text, "id": hid})
    return md.renderer.render(tokens, md.options, {}), toc


def apply_callouts(body):
    def repl(m):
        kind = m.group(1)
        if kind not in CALLOUTS:
            return m.group(0)
        cls, label = CALLOUTS[kind]
        return f'<blockquote class="callout {cls}">\n<p><span class="ctitle">{label}</span>'
    return re.sub(r"<blockquote>\s*<p>\[!([A-Z]+)\]\s*", repl, body)


def page_html(doc, index, body, toc, pages):
    items = []
    for i, e in enumerate(toc):
        pg = "" if pages is None else (pages[i] or "")
        pg = "000" if pages is None else pg
        items.append(
            f'<li class="t{e["level"]}"><a href="#{e["id"]}"><span class="lbl">{e["no"]}&nbsp; '
            f'{html.escape(e["text"])}</span><span class="dots"></span><span class="pg">{pg}</span></a></li>')
    title = html.escape(doc["title"])
    css_title = doc["title"].replace("\\", "\\\\").replace('"', '\\"').replace("<", "\\3c ")  # CSS string, not HTML
    page_css = f"""
@page {{ size: A4; margin: 18mm 15mm 18mm 15mm;
  @top-left {{ content: "Automation Testing Interview Preparation"; font: 7.5pt 'Segoe UI', Arial; color: #7b8794; }}
  @top-right {{ content: "{css_title}"; font: 7.5pt 'Segoe UI', Arial; color: #7b8794; }}
  @bottom-center {{ content: "Page " counter(page) " of " counter(pages); font: 8pt 'Segoe UI', Arial; color: #52606d; }} }}
@page :first {{ @top-left {{ content: none; }} @top-right {{ content: none; }} @bottom-center {{ content: none; }} }}
pre.hl {{ background: #272822; }}
pre.mermaid {{ background: none; border: none; color: #1f2933; text-align: center; white-space: pre; }}
pre.mermaid svg {{ max-width: 100%; height: auto; max-height: 200mm; }}
"""
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>{title}</title>
<style>{BASE_CSS}{CODE_CSS}{page_css}</style></head><body>
<section class="cover">
  <div class="series">Automation Testing Interview Preparation Library</div>
  <div class="num">{index + 1:02d}</div>
  <h1 class="cover-title">{title}</h1>
  <div class="subtitle">{html.escape(doc["subtitle"])}</div>
  <div class="meta">Playwright &middot; TypeScript &middot; JavaScript &middot; API &middot; SQL &middot; CI/CD<br>
  Target: Automation QA / SDET (around 3 years of experience) &middot; Edition: December 2026</div>
</section>
<nav class="toc"><h1 style="border-bottom:3px solid #2d7a6e">Table of Contents</h1><ol>{''.join(items)}</ol></nav>
<main><div class="bodystart">BODYSTARTMARKER</div>
{body}</main>
<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
<script>
  if (window.mermaid) {{
    mermaid.initialize({{ startOnLoad: false, theme: 'neutral', securityLevel: 'loose' }});
    mermaid.run({{ querySelector: 'pre.mermaid' }}).catch(e => console.error(e));
  }}
</script>
</body></html>"""


def print_pdf(html_text, out_pdf, workdir):
    html_file = Path(workdir) / "doc.html"
    html_file.write_text(html_text, encoding="utf-8")
    cmd = [str(EDGE), "--headless", "--disable-gpu", "--no-pdf-header-footer",
           "--generate-pdf-document-outline", f"--user-data-dir={Path(workdir) / 'edge-profile'}",
           "--virtual-time-budget=20000", "--run-all-compositor-stages-before-draw",
           f"--print-to-pdf={out_pdf}", html_file.as_uri()]
    subprocess.run(cmd, check=True, capture_output=True, timeout=300)


def norm(s):
    return re.sub(r"[^0-9a-z]", "", s.lower())


def find_pages(pdf_path, toc):
    pdf = pdfium.PdfDocument(str(pdf_path))
    pages = [norm(pdf[i].get_textpage().get_text_range()) for i in range(len(pdf))]
    start = next((i for i, t in enumerate(pages) if "bodystartmarker" in t), 0)
    result, cur = [], start
    for e in toc:
        key = norm(e["no"] + e["text"])[:60]
        found = next((p for p in range(cur, len(pages)) if key and key in pages[p]), None)
        result.append(None if found is None else found + 1)
        if found is not None:
            cur = found
    total = len(pdf)
    pdf.close()
    return result, total


def build(doc, index):
    src_dir = ROOT / "_source" / doc["id"]
    parts = sorted(src_dir.glob("*.md")) if src_dir.exists() else []
    if not parts:
        print(f"SKIP {doc['id']} (no sources)")
        return
    src = "\n\n".join(p.read_text(encoding="utf-8") for p in parts)
    md = make_md()
    body, toc = number_headings(md, src)
    body = apply_callouts(body)
    out = ROOT / f"{doc['id']}.pdf"
    with tempfile.TemporaryDirectory() as tmp:
        print_pdf(page_html(doc, index, body, toc, None), out, tmp)
        pages, _ = find_pages(out, toc)
        print_pdf(page_html(doc, index, body, toc, pages), out, tmp)
    _, total = find_pages(out, toc)
    missing = sum(1 for p in pages if p is None)
    print(f"OK   {doc['id']}.pdf  pages={total}  toc={len(toc)}  toc-unresolved={missing}  parts={len(parts)}  chars={len(src)}")


if __name__ == "__main__":
    prefixes = sys.argv[1:]
    for i, d in enumerate(DOCS):
        if not prefixes or any(d["id"].startswith(p) for p in prefixes):
            build(d, i)
