import sqlite3, sys
con = sqlite3.connect(':memory:')
con.executescript(open('schema.sql', encoding='utf-8').read())
text = open('queries.sql', encoding='utf-8').read()
for block in text.split('-- ')[1:]:
    title, _, sql = block.partition('\n')
    print('==', title)
    for row in con.execute(sql):
        print('  ', row)
