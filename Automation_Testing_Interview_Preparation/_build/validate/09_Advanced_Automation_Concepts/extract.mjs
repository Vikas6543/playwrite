// Extracts every ```ts block from _source/09 parts into extracted/<part>_<n>.ts (each as its own module).
// A block preceded by <!-- novalidate --> is skipped.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '../../../_source/09_Advanced_Automation_Concepts');
const out = path.join(here, 'extracted');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
let total = 0;
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.md')).sort()) {
  const text = fs.readFileSync(path.join(src, f), 'utf8');
  const re = /(<!-- novalidate -->\s*\n)?```ts\n([\s\S]*?)```/g; let m; let n = 0;
  while ((m = re.exec(text))) { n++; if (m[1]) continue;
    fs.writeFileSync(path.join(out, `${f.slice(0, 2)}_${String(n).padStart(2, '0')}.ts`), 'export {};\n' + m[2]); total++; }
}
console.log('extracted', total);
