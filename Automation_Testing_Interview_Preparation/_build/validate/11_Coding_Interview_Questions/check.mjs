// Guide 11 snippet checker.
// ```js [flags]  -> if followed by > [!OUTPUT] with ```text fence: run with node and compare, else node --check.
// ```ts [file=rel/path.ts] [flags]
//      - file=... : written to gen/<path> as-is (page objects, helpers, *.spec.ts tests)
//      - otherwise: written to gen/snip/<part>_L<n>.mts (+ "export {}") ; if OUTPUT follows, run with node (type stripping)
//      - a ts block importing @playwright/test without file= becomes gen/<part>_L<n>.spec.ts
// flags: nocheck (skip), noexec (type-check only)
// Usage: node check.mjs [partPrefix]    then: npx tsc -p validate/11_Coding_Interview_Questions/tsconfig.json
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(here, '../../../_source/11_Coding_Interview_Questions');
const gen = path.join(here, 'gen');
const only = process.argv[2];
if (!only) fs.rmSync(gen, { recursive: true, force: true });
fs.mkdirSync(path.join(gen, 'snip'), { recursive: true });
let run = 0, checked = 0, fail = 0, skipped = 0, written = 0;
const norm = (s) => s.replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').trim();
for (const f of fs.readdirSync(srcDir).filter((x) => x.endsWith('.md')).sort()) {
  if (only && !only.split(',').some((p) => f.startsWith(p))) continue;
  const part = f.replace('.md', '');
  const lines = fs.readFileSync(path.join(srcDir, f), 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = /^```(js|ts)\b(.*)$/.exec(lines[i]);
    if (!m) continue;
    const lang = m[1];
    const flags = m[2].trim().split(/\s+/);
    const start = i + 1;
    let j = start;
    while (j < lines.length && lines[j] !== '```') j++;
    const code = lines.slice(start, j).join('\n');
    i = j;
    if (flags.includes('nocheck')) { skipped++; continue; }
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
    const fileFlag = flags.find((x) => x.startsWith('file='));
    let file, runArgs;
    if (lang === 'js') {
      const isEsm = /^(import|export) /m.test(code);
      file = path.join(gen, 'snip', `${part}_L${start}.${isEsm ? 'mjs' : 'cjs'}`);
      fs.writeFileSync(file, code + '\n');
      runArgs = [];
    } else if (fileFlag) {
      file = path.join(gen, fileFlag.slice(5));
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, code + '\n'); written++;
      runArgs = ['--experimental-transform-types', '--no-warnings'];
    } else if (/@playwright\/test/.test(code)) {
      file = path.join(gen, `${part}_L${start}.spec.ts`);
      fs.writeFileSync(file, code + '\n'); written++;
      continue;
    } else {
      file = path.join(gen, 'snip', `${part}_L${start}.mts`);
      fs.writeFileSync(file, code + (/^(import|export) /m.test(code) ? '' : '\nexport {};') + '\n'); written++;
      runArgs = ['--experimental-transform-types', '--no-warnings'];
    }
    if (expected === null || flags.includes('noexec')) {
      if (lang === 'js') {
        const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
        checked++;
        if (r.status !== 0) { fail++; console.log(`SYNTAX FAIL ${file}\n${r.stderr.split('\n').slice(0, 6).join('\n')}`); }
      }
      continue;
    }
    const r = spawnSync(process.execPath, [...runArgs, path.basename(file)], { cwd: path.dirname(file), encoding: 'utf8', timeout: 20000 });
    run++;
    const actual = norm(r.stdout + (r.stderr ? r.stderr : ''));
    if (actual !== norm(expected)) {
      fail++;
      console.log(`MISMATCH ${f}:${start}\n--- expected\n${norm(expected)}\n--- actual\n${actual}\n`);
    }
  }
}
console.log(`run=${run} js-syntax-checked=${checked} ts-written=${written} skipped=${skipped} failures=${fail}`);
