# SQL Command Families

SQL statements are grouped into five families. Interviewers love asking "Is TRUNCATE DDL or DML?" or "Which commands can be rolled back?". The grouping tells you what a command changes (structure, data or permissions) and whether you can undo it.

| Family | Full name | Commands | Changes | Typical tester use |
|---|---|---|---|---|
| **DDL** | Data Definition Language | `CREATE`, `ALTER`, `DROP`, `TRUNCATE`, `RENAME` | Structure (tables, columns, indexes) | Review migrations, create temp tables for test data |
| **DML** | Data Manipulation Language | `INSERT`, `UPDATE`, `DELETE`, `MERGE` | Data in the rows | Seed and clean test data, set up edge cases |
| **DQL** | Data Query Language | `SELECT` | Nothing; it only reads | Validate what the UI/API saved |
| **DCL** | Data Control Language | `GRANT`, `REVOKE` | Permissions | Check role-based access, read-only test users |
| **TCL** | Transaction Control Language | `BEGIN`/`START TRANSACTION`, `COMMIT`, `ROLLBACK`, `SAVEPOINT` | Transaction boundaries | Wrap test data in a transaction and roll it back |

```mermaid
flowchart TD
  SQL["SQL statements"] --> DDL["DDL - structure"]
  SQL --> DML["DML - row data"]
  SQL --> DQL["DQL - read"]
  SQL --> DCL["DCL - permissions"]
  SQL --> TCL["TCL - transactions"]
  DDL --> D1["CREATE ALTER DROP TRUNCATE"]
  DML --> M1["INSERT UPDATE DELETE MERGE"]
  DQL --> Q1["SELECT"]
  DCL --> C1["GRANT REVOKE"]
  TCL --> T1["COMMIT ROLLBACK SAVEPOINT"]
```

> [!NOTE]
> Some books put `SELECT` inside DML because it "manipulates" data for display. Both answers are accepted; just say "DQL, though some sources group it under DML".

## DDL: defining structure

DDL creates and changes database objects. In **MySQL and Oracle every DDL statement commits automatically** (an *implicit commit*), so it cannot be rolled back. **PostgreSQL and SQL Server have transactional DDL**: a `CREATE` or `ALTER` inside a transaction can be rolled back.

<!-- run -->
```sql
-- Create a table for training records
CREATE TABLE trainings (
  training_id  INT PRIMARY KEY,
  emp_id       INT NOT NULL REFERENCES employees(id),
  course       VARCHAR(100) NOT NULL,
  completed_on DATE
);

-- Add a column later (a typical migration)
ALTER TABLE trainings ADD COLUMN score INT;

INSERT INTO trainings VALUES (1, 5, 'Playwright Basics', '2024-06-10', 88);
SELECT * FROM trainings;
```

| training_id | emp_id | course | completed_on | score |
|---|---|---|---|---|
| 1 | 5 | Playwright Basics | 2024-06-10 | 88 |

Other DDL you should recognise:

```sql
-- Rename a column / table (MySQL 8, PostgreSQL, SQLite)
ALTER TABLE trainings RENAME COLUMN score TO exam_score;
ALTER TABLE trainings RENAME TO employee_trainings;

-- Change a type: syntax differs per database
ALTER TABLE employees MODIFY city VARCHAR(80);            -- MySQL, Oracle
ALTER TABLE employees ALTER COLUMN city TYPE VARCHAR(80); -- PostgreSQL
ALTER TABLE employees ALTER COLUMN city VARCHAR(80);      -- SQL Server

-- Indexes and views are DDL too
CREATE INDEX idx_emp_dept ON employees(dept_id);
DROP INDEX idx_emp_dept;  -- MySQL needs: DROP INDEX idx_emp_dept ON employees;
```

| Operation | MySQL | PostgreSQL | SQL Server | Oracle |
|---|---|---|---|---|
| Rename table | `RENAME TABLE a TO b` or `ALTER TABLE a RENAME TO b` | `ALTER TABLE a RENAME TO b` | `EXEC sp_rename 'a', 'b'` | `ALTER TABLE a RENAME TO b` / `RENAME a TO b` |
| Auto-number column | `INT AUTO_INCREMENT` | `INT GENERATED ALWAYS AS IDENTITY` or `SERIAL` | `INT IDENTITY(1,1)` | `NUMBER GENERATED AS IDENTITY` (12c+) or sequence |
| DDL in a transaction | Implicit commit | Rollback possible | Rollback possible | Implicit commit |

## DML: changing rows

### INSERT

<!-- run -->
```sql
-- Single row, column list given (always name the columns!)
INSERT INTO departments (dept_id, dept_name, location)
VALUES (7, 'Legal', 'Chennai');

-- Several rows at once
INSERT INTO departments (dept_id, dept_name, location) VALUES
  (8, 'Support', 'Kochi'),
  (9, 'Admin',   'Pune');

SELECT * FROM departments WHERE dept_id >= 7;
```

| dept_id | dept_name | location |
|---|---|---|
| 7 | Legal | Chennai |
| 8 | Support | Kochi |
| 9 | Admin | Pune |

`INSERT ... SELECT` copies rows from a query. It is very useful for backing up data before a destructive test:

<!-- run -->
```sql
CREATE TABLE employees_backup AS SELECT * FROM employees WHERE dept_id = 2;
SELECT id, first_name, salary FROM employees_backup ORDER BY id;
```

| id | first_name | salary |
|---|---|---|
| 3 | Priya | 95000 |
| 5 | Sneha | 70000 |
| 6 | Arjun | 72000 |
| 11 | Neha | 98000 |

> [!NOTE]
> `CREATE TABLE ... AS SELECT` works in MySQL, PostgreSQL, Oracle and SQLite. SQL Server uses `SELECT * INTO employees_backup FROM employees WHERE dept_id = 2;`. The copy has the data but **not** the primary key, foreign keys or indexes.

### UPDATE

<!-- run -->
```sql
-- Flat 5000 raise for the QA department
UPDATE employees
SET salary = salary + 5000
WHERE dept_id = 2;

SELECT id, first_name, salary FROM employees WHERE dept_id = 2 ORDER BY id;
```

| id | first_name | salary |
|---|---|---|
| 3 | Priya | 100000 |
| 5 | Sneha | 75000 |
| 6 | Arjun | 77000 |
| 11 | Neha | 103000 |

> [!WARNING]
> An `UPDATE` or `DELETE` **without a WHERE clause changes every row**. Before running one, run the same `WHERE` as a `SELECT` and check the row count. MySQL Workbench has "safe update mode" for this reason. In a test framework, assert the affected-row count (`result.affectedRows` in mysql2, `result.rowCount` in pg).

You can update from another table. The syntax is one of the biggest dialect differences:

```sql
-- PostgreSQL / SQL Server: UPDATE ... FROM
UPDATE employees e
SET city = d.location
FROM departments d
WHERE d.dept_id = e.dept_id AND e.city IS NULL;   -- PostgreSQL form

-- MySQL: UPDATE with JOIN
UPDATE employees e
JOIN departments d ON d.dept_id = e.dept_id
SET e.city = d.location
WHERE e.city IS NULL;

-- Portable form (all databases, including Oracle): correlated subquery
UPDATE employees
SET city = (SELECT d.location FROM departments d WHERE d.dept_id = employees.dept_id)
WHERE city IS NULL;
```

<!-- run -->
```sql
UPDATE employees
SET city = (SELECT d.location FROM departments d WHERE d.dept_id = employees.dept_id)
WHERE city IS NULL;

SELECT id, first_name, dept_id, city FROM employees WHERE id = 15;
```

| id | first_name | dept_id | city |
|---|---|---|---|
| 15 | Pooja | 3 | Mumbai |

Pooja (HR, dept 3) gets Mumbai, the HR department's location.

### DELETE

<!-- run -->
```sql
-- Delete salary history older than 2020
DELETE FROM salaries_history WHERE effective_date < '2020-01-01';
SELECT COUNT(*) AS remaining_rows FROM salaries_history;
```

| remaining_rows |
|---|
| 14 |

Only two rows were older than 2020 (history id 1, Rahul in 2017, and id 4, Vikram in 2019), so 16 - 2 = 14 remain.

A foreign key protects the parent row. Deleting a department that still has employees fails:

<!-- run:error -->
```sql
DELETE FROM departments WHERE dept_id = 2;  -- QA still has employees
```

The database answers with an error like `FOREIGN KEY constraint failed` (SQLite), `Cannot delete or update a parent row: a foreign key constraint fails` (MySQL) or `update or delete on table "departments" violates foreign key constraint` (PostgreSQL). This is exactly the kind of negative test a tester should run.

### MERGE / UPSERT

"Insert if new, update if it exists" is called an **upsert**:

```sql
-- PostgreSQL and SQLite
INSERT INTO departments (dept_id, dept_name, location) VALUES (6, 'Marketing', 'Chennai')
ON CONFLICT (dept_id) DO UPDATE SET location = excluded.location;

-- MySQL
INSERT INTO departments (dept_id, dept_name, location) VALUES (6, 'Marketing', 'Chennai')
ON DUPLICATE KEY UPDATE location = VALUES(location);   -- 8.0.20+ prefers an alias: AS new ... location = new.location

-- SQL Server, Oracle (and PostgreSQL 15+): MERGE
MERGE INTO departments t
USING (SELECT 6 AS dept_id, 'Marketing' AS dept_name, 'Chennai' AS location) s  -- Oracle: add FROM dual
ON (t.dept_id = s.dept_id)
WHEN MATCHED THEN UPDATE SET location = s.location
WHEN NOT MATCHED THEN INSERT (dept_id, dept_name, location) VALUES (s.dept_id, s.dept_name, s.location);
```

<!-- run -->
```sql
INSERT INTO departments (dept_id, dept_name, location) VALUES (6, 'Marketing', 'Chennai')
ON CONFLICT (dept_id) DO UPDATE SET location = excluded.location;
SELECT * FROM departments WHERE dept_id = 6;
```

| dept_id | dept_name | location |
|---|---|---|
| 6 | Marketing | Chennai |

Upserts are handy for **idempotent test data setup**: the seed script can run twice without failing on a duplicate key.

## DQL: reading data

`SELECT` is the only DQL command and the one you will write most. It never changes data, which is why a **read-only database user** is the safest account for test validation. The next chapter covers it in depth.

## DCL: permissions

DCL controls who can do what. SQLite has no users, so these examples are not runnable here.

```sql
-- PostgreSQL
CREATE ROLE qa_reader LOGIN PASSWORD 'from-a-secret-store';
GRANT CONNECT ON DATABASE hrcorp TO qa_reader;
GRANT USAGE ON SCHEMA public TO qa_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO qa_reader;
REVOKE SELECT ON salaries_history FROM qa_reader;

-- MySQL
CREATE USER 'qa_reader'@'%' IDENTIFIED BY 'from-a-secret-store';
GRANT SELECT ON hrcorp.* TO 'qa_reader'@'%';
REVOKE SELECT ON hrcorp.salaries_history FROM 'qa_reader'@'%';
```

| Tester use of DCL | Example |
|---|---|
| Read-only validation account | Automation can `SELECT` but never accidentally `DELETE` |
| Separate seeding account | Has `INSERT/DELETE` only on test-data tables |
| Security testing | Confirm the app's DB user cannot `DROP` tables (least privilege) |
| Data privacy | Confirm a reporting role cannot read salary or PII columns |

## TCL: transactions

TCL groups statements into one unit. `ROLLBACK` undoes everything since `BEGIN`. `SAVEPOINT` lets you undo only part of a transaction.

<!-- run -->
```sql
BEGIN;
UPDATE employees SET salary = 1 WHERE id = 1;   -- oops
ROLLBACK;
SELECT id, first_name, salary FROM employees WHERE id = 1;
```

| id | first_name | salary |
|---|---|---|
| 1 | Anita | 150000 |

<!-- run -->
```sql
BEGIN;
UPDATE employees SET salary = 160000 WHERE id = 1;
SAVEPOINT before_bonus;
UPDATE employees SET salary = 999999 WHERE id = 1;
ROLLBACK TO before_bonus;   -- undo only the second update
COMMIT;
SELECT id, first_name, salary FROM employees WHERE id = 1;
```

| id | first_name | salary |
|---|---|---|
| 1 | Anita | 160000 |

| Command | MySQL | PostgreSQL | SQL Server | Oracle |
|---|---|---|---|---|
| Start | `START TRANSACTION` / `BEGIN` | `BEGIN` / `START TRANSACTION` | `BEGIN TRANSACTION` | Implicit: starts with the first DML |
| Commit | `COMMIT` | `COMMIT` | `COMMIT TRANSACTION` | `COMMIT` |
| Partial undo | `ROLLBACK TO SAVEPOINT s` | `ROLLBACK TO SAVEPOINT s` | `SAVE TRANSACTION s` / `ROLLBACK TRANSACTION s` | `ROLLBACK TO s` |
| Default mode | Autocommit ON | Autocommit ON (each statement is its own transaction) | Autocommit ON | Autocommit OFF in SQL*Plus |

> [!TIP]
> **Test-data trick**: open a transaction, insert your test data, run the checks on the same connection, then `ROLLBACK`. The database is left clean. It only works when the code under test uses the *same connection* (e.g. integration tests of a repository class), not when a separate web server writes the data.

# DELETE vs TRUNCATE vs DROP

This is one of the five most-asked SQL interview questions. All three remove something, but at very different levels.

| Aspect | DELETE | TRUNCATE | DROP |
|---|---|---|---|
| Family | DML | DDL | DDL |
| Removes | Selected rows (or all) | All rows | Rows **and** the table structure, indexes, constraints, triggers |
| WHERE clause | Yes | No | No |
| Speed on big tables | Slow: row by row, each row logged | Fast: deallocates data pages | Fast |
| Fires DELETE triggers | Yes | No | No |
| Resets identity / auto-increment | No | Yes (MySQL, SQL Server); PostgreSQL only with `RESTART IDENTITY` | Table is gone |
| Rollback | Yes, inside a transaction | PostgreSQL, SQL Server: yes inside a transaction. MySQL, Oracle: no (implicit commit) | PostgreSQL, SQL Server: yes inside a transaction. MySQL: no. Oracle: `FLASHBACK TABLE` from the recycle bin |
| Table referenced by a foreign key | Allowed if no child rows point at the deleted rows | Fails (PostgreSQL: unless `CASCADE`) | Fails unless the FK is dropped first (`CASCADE CONSTRAINTS` in Oracle, `CASCADE` in PostgreSQL) |
| Needed permission | DELETE | ALTER (MySQL: DROP; SQL Server: ALTER) | DROP / ownership |

```mermaid
flowchart LR
  A["Need to remove data?"] --> B{"Some rows only?"}
  B -->|Yes| DEL["DELETE ... WHERE"]
  B -->|No, all rows| C{"Keep the table?"}
  C -->|Yes| D{"Need triggers or rollback in MySQL?"}
  D -->|Yes| DEL2["DELETE without WHERE"]
  D -->|No| TR["TRUNCATE"]
  C -->|No| DR["DROP TABLE"]
```

SQLite has no `TRUNCATE`; `DELETE FROM t` without a WHERE does the same job (it uses a fast "truncate optimisation" internally).

```sql
DELETE FROM employee_projects WHERE project_id = 103;   -- only those rows
TRUNCATE TABLE employee_projects;                        -- all rows, keep structure
DROP TABLE employee_projects;                            -- table is gone
DROP TABLE IF EXISTS employee_projects;                  -- no error if already gone
```

> [!INTERVIEW]
> "DELETE is DML: it removes rows matching a WHERE, fires triggers, is fully logged and can be rolled back. TRUNCATE is DDL: it removes all rows quickly, does not fire triggers and resets the identity; in MySQL and Oracle it cannot be rolled back. DROP removes the table definition itself. In test cleanup I use DELETE with a WHERE on my test-data marker, never TRUNCATE on a shared environment."

# Data Types

Choosing the right type prevents whole classes of bugs. As a tester you meet types when you check **boundary values** (what happens with a 51-character name in a `VARCHAR(50)` column?) and when you compare values in automation (a `DECIMAL` column comes back as a **string** in mysql2 and pg).

## Common types across databases

| Category | Standard / MySQL | PostgreSQL | SQL Server | Oracle |
|---|---|---|---|---|
| Whole numbers | `INT`, `BIGINT`, `SMALLINT`, `TINYINT` (MySQL) | `INTEGER`, `BIGINT`, `SMALLINT` | `INT`, `BIGINT`, `SMALLINT`, `TINYINT` | `NUMBER(10)` |
| Exact decimals (money) | `DECIMAL(10,2)` | `NUMERIC(10,2)` | `DECIMAL(10,2)`, `MONEY` | `NUMBER(10,2)` |
| Approximate | `FLOAT`, `DOUBLE` | `REAL`, `DOUBLE PRECISION` | `FLOAT`, `REAL` | `BINARY_DOUBLE`, `FLOAT` |
| Fixed-length text | `CHAR(n)` | `CHAR(n)` | `CHAR(n)`, `NCHAR(n)` | `CHAR(n)` |
| Variable text | `VARCHAR(n)` | `VARCHAR(n)`, `TEXT` | `VARCHAR(n)`, `NVARCHAR(n)` (Unicode) | `VARCHAR2(n)`, `NVARCHAR2(n)` |
| Long text | `TEXT`, `LONGTEXT` | `TEXT` | `VARCHAR(MAX)` | `CLOB` |
| Date only | `DATE` | `DATE` | `DATE` | `DATE` (also stores time!) |
| Date + time | `DATETIME`, `TIMESTAMP` | `TIMESTAMP`, `TIMESTAMPTZ` | `DATETIME2`, `DATETIMEOFFSET` | `TIMESTAMP`, `TIMESTAMP WITH TIME ZONE` |
| Boolean | `BOOLEAN` (alias of `TINYINT(1)`) | `BOOLEAN` | `BIT` | `BOOLEAN` only from 23ai; earlier `NUMBER(1)` or `CHAR(1)` |
| JSON | `JSON` | `JSON`, `JSONB` | `NVARCHAR(MAX)` + JSON functions (native `json` type in 2025) | `JSON` (21c+) |
| Unique id | `CHAR(36)` / `BINARY(16)` | `UUID` | `UNIQUEIDENTIFIER` | `RAW(16)` |
| Binary | `BLOB`, `VARBINARY` | `BYTEA` | `VARBINARY(MAX)` | `BLOB` |

## CHAR vs VARCHAR

- `CHAR(10)` always stores 10 characters and pads with spaces. Good for fixed codes like country `'IN '`, currency `'INR'`.
- `VARCHAR(10)` stores only what you give it, up to 10.
- Tester angle: a `CHAR` column may return `'IN        '` with trailing spaces in some drivers, and an exact string assertion fails. Trim, or know your column type.

## Why money must not be FLOAT

`FLOAT` and `DOUBLE` are binary approximations. Some decimal numbers cannot be stored exactly:

<!-- run -->
```sql
SELECT 0.1 + 0.2 AS float_sum, 0.1 + 0.2 = 0.3 AS is_equal;
```

| float_sum | is_equal |
|---|---|
| 0.30 | 0 |

The sum is really `0.30000000000000004`; the result table rounds it for display, but the comparison shows `0` (false). Use `DECIMAL`/`NUMERIC` for money, and in JavaScript tests compare money as strings or in integer paise/cents.

## Date and time pitfalls

- Store timestamps in **UTC** (`TIMESTAMPTZ` in PostgreSQL). A test that creates a record at 23:30 IST and checks "created today" can fail because the server stores 18:00 UTC.
- Oracle `DATE` includes a time part, so `WHERE hire_date = DATE '2024-10-01'` misses rows saved with a time. Use a range: `hire_date >= DATE '2024-10-01' AND hire_date < DATE '2024-10-02'`.
- SQLite has no real date type. It stores dates as text `'YYYY-MM-DD'`, which still sorts and compares correctly because the format is fixed-width.

## Boundary testing with types

| Column | Boundary tests |
|---|---|
| `first_name VARCHAR(50)` | 50 chars (pass), 51 chars (error in strict mode; **MySQL in non-strict mode silently truncates**), empty string, Unicode names like `'Zoë'`, emoji |
| `salary INT CHECK (salary > 0)` | 0, -1, 1, 2147483647 (INT max), 2147483648 (overflow) |
| `DECIMAL(10,2)` | 3 decimal places (rounded or rejected?), 99999999.99 (max) |
| `hire_date DATE` | `'2024-02-29'` (leap day), `'2023-02-29'` (invalid), far future |

> [!WARNING]
> SQLite uses **type affinity**: it will happily store the text `'abc'` in an `INT` column. Never use SQLite to prove that a *type* constraint works in MySQL or PostgreSQL; use the real database engine for that kind of test.

# Commands and Types Question Bank

## Beginner

### Q1. What are DDL, DML, DQL, DCL and TCL? Give one command of each.
DDL defines structure (`CREATE TABLE`), DML changes rows (`INSERT`), DQL reads rows (`SELECT`), DCL manages permissions (`GRANT`) and TCL manages transactions (`COMMIT`).

### Q2. What is the difference between DELETE and TRUNCATE?
DELETE is DML, can use WHERE, removes rows one at a time, fires triggers, keeps the identity counter and can be rolled back. TRUNCATE is DDL, removes all rows by deallocating pages, does not fire triggers, resets the identity and in MySQL/Oracle commits implicitly so it cannot be rolled back.

### Q3. Why should you always list the columns in an INSERT?
`INSERT INTO t VALUES (...)` depends on column order. When a migration adds or reorders a column, the statement fails or, worse, puts values in the wrong columns. Naming the columns makes test-data scripts survive schema changes.

### Q4. What happens if you run UPDATE without WHERE?
Every row in the table is updated. Always preview with a SELECT using the same WHERE, run it in a transaction, and check the affected-row count.

### Q5. What is the difference between CHAR and VARCHAR?
CHAR is fixed length and pads with spaces; VARCHAR stores only the actual characters up to the limit. Use CHAR for fixed codes, VARCHAR for names and emails.

## Intermediate

### Q6. Can DDL be rolled back?
It depends on the database. PostgreSQL and SQL Server support transactional DDL: `BEGIN; DROP TABLE x; ROLLBACK;` brings the table back. MySQL and Oracle commit implicitly before and after DDL, so it cannot be rolled back (Oracle can use `FLASHBACK TABLE ... TO BEFORE DROP`).

### Q7. Which data type would you use for salary, and why?
`DECIMAL(12,2)` (or `NUMERIC`), because it is exact. FLOAT gives rounding errors (0.1 + 0.2 is not 0.3). Our sample uses `INT` for simplicity because salaries are whole rupees.

### Q8. What is an upsert and how is it written?
Insert-or-update in one statement. PostgreSQL/SQLite: `INSERT ... ON CONFLICT (key) DO UPDATE`. MySQL: `INSERT ... ON DUPLICATE KEY UPDATE`. SQL Server/Oracle: `MERGE`. Testers use it to write idempotent seed scripts.

### Q9. How do you copy a table with its data?
`CREATE TABLE copy AS SELECT * FROM original;` (MySQL, PostgreSQL, Oracle, SQLite) or `SELECT * INTO copy FROM original;` (SQL Server). Constraints and indexes are not copied. MySQL `CREATE TABLE copy LIKE original;` copies the structure with indexes, but no data.

## Advanced

### Q10. Why is TRUNCATE faster than DELETE?
DELETE writes an undo/redo log entry for every row, checks constraints and fires triggers per row. TRUNCATE deallocates whole data pages and logs only the deallocation, so its cost hardly depends on the row count.

### Q11. TRUNCATE fails with a foreign key error even though the child table is empty. Why?
MySQL and SQL Server refuse to TRUNCATE a table that is *referenced* by any foreign key, whether or not child rows exist, because TRUNCATE does not check rows one by one. Use `DELETE`, drop the FK temporarily, or in PostgreSQL use `TRUNCATE parent, child` or `TRUNCATE ... CASCADE`.

### Q12. Why do DECIMAL columns come back as strings in Node.js drivers?
JavaScript `number` is a 64-bit float and cannot hold every DECIMAL exactly. `pg` and `mysql2` return DECIMAL/NUMERIC (and pg returns BIGINT) as strings by default to avoid silent precision loss. In tests compare `'95000.00'` as a string, or convert carefully with `Number()` when you know the range is safe.

## Scenario-based

### Q13. You need to clean test data after a run on a shared QA database. DELETE or TRUNCATE?
DELETE with a WHERE on a test-data marker (e.g. `email LIKE 'autotest+%@hrcorp.com'` or a `created_by = 'automation'` column), in child-to-parent order. TRUNCATE would wipe other testers' data and is often not allowed by permissions.

### Q14. A developer's migration changes `email VARCHAR(100)` to `VARCHAR(50)`. What do you test?
That existing data longer than 50 characters was handled (migration fails, or rows are truncated silently in non-strict MySQL), the UI field max length matches the new limit, the API returns a clear validation error for 51+ characters, and the unique constraint and index still exist after the change.

## Tricky

### Q15. Is TRUNCATE DML or DDL?
DDL, even though it removes data, because it works on the table's storage rather than on individual rows, takes a table-level lock and (in most databases) commits implicitly.

### Q16. Does DELETE free disk space?
Not immediately. The space is marked reusable inside the table. PostgreSQL needs `VACUUM` (autovacuum) and MySQL InnoDB `OPTIMIZE TABLE` to compact. TRUNCATE and DROP release the space.

### Q17. Can you DROP a table that a view depends on?
PostgreSQL refuses unless you use `DROP TABLE ... CASCADE`, which also drops the view. MySQL, SQL Server and Oracle allow the drop and leave the view invalid until the table is recreated.

## Frequently asked

### Q18. Which statements can be rolled back?
All DML (INSERT, UPDATE, DELETE, MERGE) inside a transaction. DDL only in databases with transactional DDL (PostgreSQL, SQL Server). Once `COMMIT` runs, nothing can be rolled back; you need a new correcting transaction or a backup.

## Follow-ups

> [!FOLLOWUP]
> - What is a savepoint? A named point inside a transaction you can roll back to without undoing the whole transaction.
> - What is autocommit? A mode where every statement is committed immediately. It is ON by default in MySQL, PostgreSQL and SQL Server client libraries.
> - Does TRUNCATE reset AUTO_INCREMENT? Yes in MySQL and SQL Server; in PostgreSQL only with `RESTART IDENTITY`.
