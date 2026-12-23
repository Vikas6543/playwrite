// Extracts every ```js block from the guide sources.
// - If followed by a > [!OUTPUT] block containing a ```text fence: run with node and compare.
// - Otherwise: node --check (syntax only).
// Info flags: ```js esm (run as .mjs), ```js noexec (syntax check only), ```js nocheck (skip entirely)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(here, '../../../_source/03_JavaScript_Interview_Guide');
const outDir = path.join(here, 'snippets');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const only = process.argv[2];
let run = 0, checked = 0, fail = 0, skipped = 0;
for (const f of fs.readdirSync(srcDir).filter((x) => x.endsWith('.md')).sort()) {
  if (only && !f.startsWith(only)) continue;
  const lines = fs.readFileSync(path.join(srcDir, f), 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = /^```js\b(.*)$/.exec(lines[i]);
    if (!m) continue;
    const flags = m[1].trim().split(/\s+/);
    const start = i + 1;
    let j = start;
    while (j < lines.length && lines[j] !== '```') j++;
    const code = lines.slice(start, j).join('\n');
    i = j;
    if (flags.includes('nocheck')) { skipped++; continue; }
    // look for OUTPUT
    let k = j + 1;
    while (k < lines.length && lines[k].trim() === '') k++;
    let expected = null;
    if (k < lines.length && /^> \[!OUTPUT\]/.test(lines[k])) {
      let a = k + 1;
      if (/^> ```/.test(lines[a])) {
        let b = a + 1; const exp = [];
        while (b < lines.length && !/^> ```\s*$/.test(lines[b])) { exp.push(lines[b].replace(/^> ?/, '')); b++; }
        expected = exp.join('\n');
      }
    }
    const isEsm = flags.includes('esm') || /^(import|export) /m.test(code);
    const name = `${f.replace('.md', '')}_L${start}.${isEsm ? 'mjs' : 'cjs'}`;
    const file = path.join(outDir, name);
    fs.writeFileSync(file, code + '\n');
    if (expected === null || flags.includes('noexec')) {
      const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      checked++;
      if (r.status !== 0) { fail++; console.log(`SYNTAX FAIL ${name}\n${r.stderr.split('\n').slice(0, 6).join('\n')}`); }
      continue;
    }
    const r = spawnSync(process.execPath, [name], { cwd: outDir, encoding: 'utf8', timeout: 20000 });
    run++;
    const norm = (s) => s.replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').trim();
    const actual = norm(r.stdout + (r.stderr ? r.stderr : ''));
    if (actual !== norm(expected)) {
      fail++;
      console.log(`MISMATCH ${name}\n--- expected\n${norm(expected)}\n--- actual\n${actual}\n`);
    }
  }
}
console.log(`run=${run} syntax-checked=${checked} skipped=${skipped} failures=${fail}`);
