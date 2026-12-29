// Extracts ```ts / ```json fences from _source/04 parts and type-checks them.
// Directives (HTML comment on the line(s) right before a fence):
//   <!-- skip -->                 do not extract
//   <!-- file: rel/path.ts -->    write to that path inside the part folder (shared by blocks of the part)
//   <!-- opts: {...} -->          extra compilerOptions (block goes in its own project)
// Expected errors: a comment `// error TSxxxx: message` refers to an error on that line or up to 3 lines above.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '../../../_source/04_TypeScript_Interview_Guide');
const out = path.join(here, 'extracted');
fs.rmSync(out, { recursive: true, force: true });
const only = process.argv[2];
const projects = new Map(); // dir -> opts
const expected = []; // {file, line, code, msg}
for (const part of fs.readdirSync(src).filter(f => f.endsWith('.md')).sort()) {
  if (only && !part.startsWith(only)) continue;
  const lines = fs.readFileSync(path.join(src, part), 'utf8').split(/\r?\n/);
  let n = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = /^```(ts|json)\s*$/.exec(lines[i]);
    if (!m) { if (/^```/.test(lines[i])) { i++; while (i < lines.length && !/^```\s*$/.test(lines[i])) i++; } continue; }
    const lang = m[1];
    const dirs = [];
    for (let k = i - 1; k >= 0 && /^<!--.*-->\s*$/.test(lines[k]); k--) dirs.push(lines[k]);
    const body = [];
    let j = i + 1;
    while (j < lines.length && !/^```\s*$/.test(lines[j])) body.push(lines[j++]);
    const startLine = i + 2;
    i = j;
    n++;
    if (dirs.some(d => /<!--\s*skip\s*-->/.test(d))) continue;
    const fileDir = dirs.map(d => /<!--\s*file:\s*(\S+)\s*-->/.exec(d)).find(Boolean);
    const optsDir = dirs.map(d => /<!--\s*opts:\s*(\{.*\})\s*-->/.exec(d)).find(Boolean);
    if (lang === 'json' && !fileDir) continue;
    const base = part.replace(/\.md$/, '');
    const projDir = path.join(out, optsDir ? `${base}__b${n}` : base);
    const opts = optsDir ? JSON.parse(optsDir[1]) : {};
    projects.set(projDir, opts);
    const rel = fileDir ? fileDir[1] : `block_${String(n).padStart(3, '0')}.ts`;
    const file = path.join(projDir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    let text = body.join('\n') + '\n';
    if (lang === 'ts' && !/^\s*(import|export)\s/m.test(text) && !fileDir?.[1].endsWith('.d.ts')) text += 'export {};\n';
    fs.writeFileSync(file, text);
    body.forEach((l, idx) => {
      const e = /\/\/\s*error (TS\d+):\s*(.*)$/.exec(l);
      if (e) expected.push({ file: path.resolve(file), line: idx + 1, code: e[1], msg: e[2].trim(), md: `${part}:${startLine + idx}`, hit: false });
    });
  }
}
const tsc = path.resolve(here, '../../node_modules/.bin/tsc');
const actual = [];
for (const [dir, opts] of projects) {
  // place a jsonc file to mark any .json data as module
  fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ extends: path.relative(dir, path.join(here, '../tsconfig.base.json')).replace(/\\/g, '/'), compilerOptions: { ...opts }, include: ['**/*.ts'] }, null, 1));
  let output = '';
  try { output = execFileSync(process.execPath, [path.resolve(here, '../../node_modules/typescript/bin/tsc'), '-p', dir, '--pretty', 'false'], { encoding: 'utf8', cwd: path.resolve(here, '../..') }); }
  catch (e) { output = (e.stdout || '') + (e.stderr || ''); }
  for (const l of output.split(/\r?\n/)) {
    const m = /^(.*?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(l);
    if (m) actual.push({ file: path.resolve(dir, m[1]).startsWith(dir) ? path.resolve(m[1]) : path.resolve(m[1]), rawFile: m[1], line: +m[2], code: m[4], msg: m[5] });
    else if (l.trim() && !l.startsWith('  ')) actual.push({ file: '?', rawFile: l, line: 0, code: '?', msg: l });
  }
}
let bad = 0;
for (const a of actual) {
  const af = path.resolve(path.join(here, '../..'), a.rawFile);
  const ex = expected.find(e => !e.hit && e.file.toLowerCase() === af.toLowerCase() && e.code === a.code && a.line <= e.line && a.line >= e.line - 3);
  if (ex) { ex.hit = true; if (!a.msg.startsWith(ex.msg.replace(/\s*\.\.\.$/, ''))) { bad++; console.log(`MSG MISMATCH ${ex.md}\n   expected: ${ex.msg}\n   actual:   ${a.msg}`); } }
  else { bad++; console.log(`UNEXPECTED ${a.rawFile}(${a.line}) ${a.code}: ${a.msg}`); }
}
for (const e of expected) if (!e.hit) { bad++; console.log(`MISSING ${e.md} ${e.code}: ${e.msg}`); }
console.log(`projects=${projects.size} expectedErrors=${expected.length} actualErrors=${actual.length} problems=${bad}`);
process.exitCode = bad ? 1 : 0;
