"""Validate / fill SQL result tables in guide 07.

Conventions in the Markdown:
  <!-- schema -->      the next ```sql block is the seed script (run before every block)
  <!-- run -->         run the next ```sql block on a fresh seeded DB; the markdown table right
                       after the block must equal the result of the LAST row-returning statement
  <!-- run:exec -->    run the next ```sql block on a fresh seeded DB; only check it does not fail
  <!-- run:error -->   the block is expected to FAIL (constraint demos)
Usage:  python sqlcheck.py <source_dir> [--fill]
"""
import glob, os, re, sqlite3, sys

src_dir = sys.argv[1]
fill = '--fill' in sys.argv
files = sorted(glob.glob(os.path.join(src_dir, '*.md')))

def blocks_in(lines):
    i = 0
    while i < len(lines):
        m = re.match(r'\s*<!-- (schema|run|run:exec|run:error) -->\s*$', lines[i])
        if m:
            j = i + 1
            while lines[j].strip() == '':
                j += 1
            assert lines[j].startswith('```sql'), f'marker not followed by sql fence at line {i+1}'
            k = j + 1
            while not lines[k].startswith('```'):
                k += 1
            yield m.group(1), i, j, k  # kind, marker line, fence open, fence close
            i = k
        i += 1

def split_statements(sql):
    stmts, cur = [], ''
    for line in sql.splitlines(keepends=True):
        cur += line
        if sqlite3.complete_statement(cur):
            if cur.strip():
                stmts.append(cur.strip())
            cur = ''
    if cur.strip() and not all(l.strip().startswith('--') or not l.strip() for l in cur.splitlines()):
        stmts.append(cur.strip())
    return stmts

def fmt(v):
    if v is None:
        return 'NULL'
    if isinstance(v, float):
        return f'{v:.2f}'
    return str(v).replace('|', '\\|')

def to_table(cols, rows):
    out = ['| ' + ' | '.join(cols) + ' |', '|' + '|'.join(['---'] * len(cols)) + '|']
    for r in rows:
        out.append('| ' + ' | '.join(fmt(v) for v in r) + ' |')
    return out

schema_sql = None
for f in files:
    lines = open(f, encoding='utf-8').read().split('\n')
    for kind, mi, a, b in blocks_in(lines):
        if kind == 'schema':
            schema_sql = '\n'.join(lines[a + 1:b])
assert schema_sql, 'no schema block found'

def fresh():
    con = sqlite3.connect(':memory:')
    con.execute('PRAGMA foreign_keys = ON')
    con.executescript(schema_sql)
    return con

total = ok = bad = 0
for f in files:
    text = open(f, encoding='utf-8').read()
    lines = text.split('\n')
    out = []
    pos = 0
    changed = False
    for kind, mi, a, b in blocks_in(lines):
        if kind == 'schema':
            continue
        total += 1
        sql = '\n'.join(lines[a + 1:b])
        con = fresh()
        cols, rows, err = None, None, None
        try:
            for st in split_statements(sql):
                cur = con.execute(st)
                if cur.description:
                    cols = [d[0] for d in cur.description]
                    rows = cur.fetchall()
        except Exception as e:  # noqa
            err = e
        where = f'{os.path.basename(f)}:{a+1}'
        if kind == 'run:error':
            if err is None:
                bad += 1; print(f'EXPECTED ERROR but succeeded  {where}')
            else:
                ok += 1
            continue
        if err is not None:
            bad += 1; print(f'ERROR {where}: {err}')
            continue
        if kind == 'run:exec':
            ok += 1
            continue
        if cols is None:
            bad += 1; print(f'NO RESULT SET {where}')
            continue
        expected = to_table(cols, rows)
        # locate existing table / placeholder after fence
        k = b + 1
        while k < len(lines) and lines[k].strip() == '':
            k += 1
        t_start = k
        if k < len(lines) and lines[k].strip() == 'RESULT':
            t_end = k + 1
        else:
            t_end = k
            while t_end < len(lines) and lines[t_end].startswith('|'):
                t_end += 1
        current = lines[t_start:t_end]
        if current == expected:
            ok += 1
        else:
            if fill:
                out.append((t_start, t_end, expected)); ok += 1
            else:
                bad += 1
                print(f'MISMATCH {where}\n  expected:\n    ' + '\n    '.join(expected) + '\n  found:\n    ' + '\n    '.join(current))
    if fill and out:
        for s, e, exp in reversed(out):
            lines[s:e] = exp
        open(f, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
        print(f'filled {len(out)} table(s) in {os.path.basename(f)}')

print(f'SQL blocks checked: {total}  ok={ok}  failed={bad}')
sys.exit(1 if bad else 0)
