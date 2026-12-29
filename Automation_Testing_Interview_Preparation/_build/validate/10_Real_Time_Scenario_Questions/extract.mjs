// Extracts every ```ts fence from guide 10 sources into snippets/<part>_L<line>.ts
import fs from 'node:fs'; import path from 'node:path';
const src = path.resolve(import.meta.dirname, '../../../_source/10_Real_Time_Scenario_Questions');
const out = path.join(import.meta.dirname, 'snippets');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
let n = 0;
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.md')).sort()) {
  const lines = fs.readFileSync(path.join(src, f), 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (/^```ts\s*$/.test(lines[i])) {
      const start = i + 1; const body = [];
      for (i++; i < lines.length && !/^```\s*$/.test(lines[i]); i++) body.push(lines[i]);
      fs.writeFileSync(path.join(out, `${f.replace('.md', '')}_L${start}.ts`), body.join('\n') + '\nexport {};\n');
      n++;
    }
  }
}
console.log('extracted', n, 'ts snippets');
