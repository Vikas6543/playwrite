// Builds every guide in ../_source/<id>/*.md into ../<id>.pdf
// Usage: node build.mjs            (all documents)
//        node build.mjs 01 06      (only documents whose id starts with these prefixes)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const docs = JSON.parse(fs.readFileSync(path.join(here, 'docs.json'), 'utf8'));
const css = fs.readFileSync(path.join(here, 'style.css'), 'utf8');
const mermaidJs = path.join(here, 'node_modules', 'mermaid', 'dist', 'mermaid.min.js');
const filters = process.argv.slice(2);

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const langAlias = { ts: 'typescript', js: 'javascript', sh: 'bash', shell: 'bash', yml: 'yaml', jenkinsfile: 'groovy', env: 'ini', dotenv: 'ini', text: 'plaintext', txt: 'plaintext', console: 'plaintext', output: 'plaintext' };

function makeMd() {
  const md = new MarkdownIt({ html: true, linkify: false, typographer: false });
  const defaultFence = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const t = tokens[idx];
    const info = (t.info || '').trim().split(/\s+/)[0].toLowerCase();
    if (info === 'mermaid') return `<div class="diagram">${escapeHtml(t.content)}</div>\n`;
    const lang = langAlias[info] || info;
    let body;
    if (lang && lang !== 'plaintext' && hljs.getLanguage(lang)) {
      body = hljs.highlight(t.content, { language: lang, ignoreIllegals: true }).value;
    } else {
      body = escapeHtml(t.content);
    }
    const label = info ? `<span class="lang">${escapeHtml(info)}</span>` : '';
    return `<pre>${label}<code>${body}</code></pre>\n`;
  };
  return md;
}

function numberHeadings(md, src) {
  const tokens = md.parse(src, {});
  const toc = [];
  let c1 = 0, c2 = 0, c3 = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== 'heading_open') continue;
    const level = Number(t.tag.slice(1));
    const inline = tokens[i + 1];
    const text = inline.content.replace(/[*`_]/g, '');
    let no = null;
    if (level === 1) { c1++; c2 = 0; c3 = 0; no = `${c1}`; }
    else if (level === 2) { c2++; c3 = 0; no = `${c1}.${c2}`; }
    else if (level === 3) { c3++; no = c1 ? `${c1}.${c2}.${c3}` : null; }
    const id = `h-${toc.length}`;
    t.attrSet('id', id);
    if (no && level <= 2) {
      toc.push({ level, no, text, id });
    }
    if (no && level <= 3) {
      t.meta = { no };
    }
  }
  md.renderer.rules.heading_open = (tks, idx) => {
    const t = tks[idx];
    const id = t.attrGet('id');
    const no = t.meta?.no;
    return `<${t.tag}${id ? ` id="${id}"` : ''}>` + (no ? `<span class="secno">${no}${t.tag === 'h1' ? '.' : ''}</span>` : '');
  };
  return { html: md.renderer.render(tokens, md.options, {}), toc };
}

const calloutLabels = {
  INTERVIEW: ['interview', 'Interview Tip'], TIP: ['tip', 'Tip'], NOTE: ['note', 'Note'],
  WARNING: ['warning', 'Warning / Common Mistake'], OUTDATED: ['outdated', 'Outdated vs Modern Approach'],
  OUTPUT: ['output', 'Expected Output'], FOLLOWUP: ['followup', 'Follow-up Questions'],
};
function applyCallouts(html) {
  return html.replace(/<blockquote>\s*<p>\[!([A-Z]+)\]\s*/g, (m, kind) => {
    const c = calloutLabels[kind];
    if (!c) return m;
    return `<blockquote class="callout ${c[0]}"><p><span class="ctitle">${c[1]}</span>`;
  });
}

function pageHtml(doc, index, body, toc, pages) {
  const tocItems = toc.map((e, i) => {
    const pg = pages ? (pages[i] ?? '') : '000';
    return `<li class="t${e.level}"><a href="#${e.id}"><span class="lbl">${e.no}${e.level === 1 ? '.' : ''}&nbsp; ${escapeHtml(e.text)}</span><span class="dots"></span><span class="pg">${pg}</span></a></li>`;
  }).join('\n');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title><style>${css}</style></head><body>
<section class="cover">
  <div class="series">Automation Testing Interview Preparation Library</div>
  <div class="num">${String(index + 1).padStart(2, '0')}</div>
  <h1 class="cover-title">${escapeHtml(doc.title)}</h1>
  <div class="subtitle">${escapeHtml(doc.subtitle)}</div>
  <div class="meta">Playwright &middot; TypeScript &middot; JavaScript &middot; API &middot; SQL &middot; CI/CD<br>Target: Automation QA / SDET (around 3 years of experience) &middot; Edition: December 2026</div>
</section>
<nav class="toc"><h1 style="border-bottom:3px solid #2d7a6e">Table of Contents</h1><ol>${tocItems}</ol></nav>
<main><div class="bodystart">BODYSTARTMARKER</div>
${body}</main>
</body></html>`;
}

async function renderPdf(browser, html, outFile, title) {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  const hasMermaid = await page.locator('.diagram').count();
  const errors = [];
  if (hasMermaid) {
    await page.addScriptTag({ path: mermaidJs });
    const errs = await page.evaluate(async () => {
      const out = [];
      // eslint-disable-next-line no-undef
      mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose', flowchart: { htmlLabels: true, useMaxWidth: true } });
      for (const el of document.querySelectorAll('.diagram')) {
        const src = el.textContent;
        try {
          // eslint-disable-next-line no-undef
          const { svg } = await mermaid.render('m' + Math.random().toString(36).slice(2), src);
          el.innerHTML = svg;
        } catch (e) {
          out.push(String(e.message || e).slice(0, 200) + ' :: ' + src.slice(0, 80).replace(/\n/g, ' | '));
          el.outerHTML = '<pre><code>' + src.replace(/</g, '&lt;') + '</code></pre>';
        }
      }
      return out;
    });
    errors.push(...errs);
  }
  await page.pdf({
    path: outFile, format: 'A4', printBackground: true, outline: true, tagged: true,
    margin: { top: '18mm', bottom: '18mm', left: '15mm', right: '15mm' },
    displayHeaderFooter: true,
    headerTemplate: `<div style="font-size:7.5px;width:100%;padding:0 15mm;color:#7b8794;display:flex;justify-content:space-between;font-family:Segoe UI,Arial"><span>Automation Testing Interview Preparation</span><span>${escapeHtml(title)}</span></div>`,
    footerTemplate: `<div style="font-size:8px;width:100%;text-align:center;color:#52606d;font-family:Segoe UI,Arial">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`,
  });
  await page.close();
  return errors;
}

const browser = await chromium.launch();
let failed = false;
for (const [index, doc] of docs.entries()) {
  if (filters.length && !filters.some((f) => doc.id.startsWith(f))) continue;
  const dir = path.join(root, '_source', doc.id);
  const parts = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort() : [];
  if (!parts.length) { console.log(`SKIP ${doc.id} (no sources)`); continue; }
  const src = parts.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n\n');
  const md = makeMd();
  const { html: rawBody, toc } = numberHeadings(md, src);
  const body = applyCallouts(rawBody);
  const outFile = path.join(root, `${doc.id}.pdf`);

  // Pass 1: placeholder page numbers, then find where each heading landed.
  const errors = await renderPdf(browser, pageHtml(doc, index, body, toc, null), outFile, doc.title);
  const headingsFile = path.join(here, `.headings-${doc.id}.json`);
  fs.writeFileSync(headingsFile, JSON.stringify(toc.map((e) => `${e.no}${e.level === 1 ? '.' : ''}${e.text}`)));
  const found = JSON.parse(execFileSync('python', [path.join(here, 'find_pages.py'), outFile, headingsFile], { encoding: 'utf8' }));
  // Pass 2: real page numbers.
  await renderPdf(browser, pageHtml(doc, index, body, toc, found.pages), outFile, doc.title);
  const missing = found.pages.filter((p) => p == null).length;
  console.log(`OK   ${doc.id}.pdf  pages=${found.total}  toc=${toc.length}  toc-unresolved=${missing}  parts=${parts.length}  chars=${src.length}`);
  for (const e of errors) { console.log(`     mermaid error: ${e}`); failed = true; }
}
await browser.close();
if (failed) process.exitCode = 1;
