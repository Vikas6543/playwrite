# Database Objects

## Views

A view is a saved query that behaves like a read-only table.

<!-- run -->
```sql
CREATE VIEW v_employee_directory AS
SELECT e.id, e.first_name || ' ' || e.last_name AS name, d.dept_name, e.city
FROM employees e
LEFT JOIN departments d ON d.dept_id = e.dept_id;

SELECT * FROM v_employee_directory WHERE dept_name IS NULL OR city IS NULL;
```

| id | name | dept_name | city |
|---|---|---|---|
| 13 | Divya Joshi | NULL | Pune |
| 15 | Pooja Bhatt | HR | NULL |

| Use | Why testers care |
|---|---|
| Hide complexity (joins) behind a simple name | Reports and APIs often read from views; test the view's logic like a query |
| Restrict columns (no salary) for some users | Security tests: can a restricted user still read salaries? |
| A stable interface while tables change | Migration tests: views must still return the same data |

A **materialized view** (PostgreSQL, Oracle; indexed views in SQL Server) stores the result physically and must be refreshed. A classic bug: the dashboard reads a stale materialized view.

## Constraints

| Constraint | Guarantees | Negative test |
|---|---|---|
| `PRIMARY KEY` | Unique, not NULL row identity | Insert a duplicate id → rejected |
| `FOREIGN KEY` | The referenced row exists | Insert an employee with `dept_id = 99` → rejected; delete a department that has employees → rejected or cascaded |
| `UNIQUE` | No duplicate values (NULLs usually allowed) | Register two users with the same email → rejected |
| `NOT NULL` | A value is always present | Insert without `last_name` → rejected |
| `CHECK` | A rule holds | `salary = -5` → rejected |
| `DEFAULT` | A value when none is given | Insert without `hours_per_week` → 40 |

What a violation looks like (SQLite messages; other databases word them differently):

```text
INSERT INTO employees (id, first_name, last_name, email, salary, hire_date) VALUES (1, 'X', 'Y', 'x@y.com', 1000, '2025-01-01');
Error: UNIQUE constraint failed: employees.id

INSERT INTO employees (id, first_name, last_name, email, salary, hire_date) VALUES (99, 'X', 'Y', 'anita.sharma@hrcorp.com', 1000, '2025-01-01');
Error: UNIQUE constraint failed: employees.email

INSERT INTO employees (id, first_name, last_name, email, salary, hire_date) VALUES (99, 'X', 'Y', 'x@y.com', -5, '2025-01-01');
Error: CHECK constraint failed: salary > 0
```

> [!WARNING] SQLite enforces foreign keys only after `PRAGMA foreign_keys = ON;`. MySQL's MyISAM engine ignores them completely. "The FK exists in the diagram" doesn't mean it's enforced, so test it.

`ON DELETE` options decide what happens to child rows when a parent is deleted:

| Option | Effect when a department is deleted |
|---|---|
| `RESTRICT` / `NO ACTION` (default) | Deletion is refused while employees reference it |
| `CASCADE` | Its employees are deleted too (dangerous for HR data!) |
| `SET NULL` | Employees stay, `dept_id` becomes NULL |
| `SET DEFAULT` | `dept_id` becomes the column default |

## Keys vocabulary

| Key | Meaning |
|---|---|
| Super key | Any set of columns that uniquely identifies a row |
| Candidate key | A minimal super key (`id`, or `email`) |
| Primary key | The chosen candidate key |
| Alternate key | Candidate keys that weren't chosen (`email`, enforced with UNIQUE) |
| Composite key | A key with more than one column (`employee_projects (emp_id, project_id)`) |
| Foreign key | A column referencing another table's key |
| Surrogate vs natural key | A generated id vs a real-world value (PAN, email) |

## Indexes

An index is a separate, sorted structure (usually a B-tree) that lets the database find rows without scanning the whole table, like a book's index.

<!-- run -->
```sql
EXPLAIN QUERY PLAN
SELECT * FROM employees WHERE last_name = 'Iyer';
```

| id | parent | notused | detail |
|---|---|---|---|
| 2 | 0 | 216 | SCAN employees |

<!-- run -->
```sql
CREATE INDEX idx_employees_last_name ON employees(last_name);

EXPLAIN QUERY PLAN
SELECT * FROM employees WHERE last_name = 'Iyer';
```

| id | parent | notused | detail |
|---|---|---|---|
| 3 | 0 | 62 | SEARCH employees USING INDEX idx_employees_last_name (last_name=?) |

Read the `detail` column: `SCAN` means a full table scan; `SEARCH ... USING INDEX` means the index is used. Other databases: `EXPLAIN` (MySQL), `EXPLAIN ANALYZE` (PostgreSQL), the execution plan in SQL Server Management Studio.

| | Benefit | Cost |
|---|---|---|
| Index | Fast WHERE, JOIN, ORDER BY on the indexed columns | Slower INSERT/UPDATE/DELETE, extra storage |
| Clustered index (SQL Server, MySQL InnoDB PK) | The table rows themselves are stored in key order; one per table | Expensive to change the key |
| Non-clustered index | A separate structure pointing to the rows; many per table | An extra lookup to fetch other columns |
| Composite index `(dept_id, salary)` | Serves filters on `dept_id`, or `dept_id` + `salary` (leftmost prefix rule) | Doesn't help a filter on `salary` alone |

Things that prevent index use:
- a function on the column (`WHERE LOWER(email) = ...`, unless there's an expression index);
- a leading wildcard (`LIKE '%sharma'`);
- implicit type conversion;
- a very low-selectivity column.

> [!INTERVIEW] "As a tester I don't design indexes, but I notice their effects. When a search API got slow with production-sized data, `EXPLAIN` showed a full scan on `orders.customer_id`. Adding an index took the query from 4 s to 20 ms. That's why our performance tests run against realistic data volumes."

## Stored procedures and functions

```sql
-- MySQL
DELIMITER //
CREATE PROCEDURE give_raise(IN p_dept_id INT, IN p_percent DECIMAL(5,2))
BEGIN
  IF p_percent <= 0 OR p_percent > 20 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Raise must be between 0 and 20 percent';
  END IF;
  UPDATE employees
     SET salary = ROUND(salary * (1 + p_percent / 100))
   WHERE dept_id = p_dept_id;
  SELECT ROW_COUNT() AS employees_updated;
END //
DELIMITER ;

CALL give_raise(2, 10);
```

| | Stored procedure | Function |
|---|---|---|
| Called with | `CALL proc(...)` / `EXEC proc` | Inside a query: `SELECT fn(x)` |
| Returns | Zero or more result sets, OUT parameters | A single value (or a table, for table-valued functions) |
| Can change data | Yes | Usually not (restricted in most databases) |
| Transactions | Can control them | Generally no |

Testing a stored procedure is like testing a function:
- valid inputs and boundaries (0, 20, 20.01);
- invalid inputs (the error is raised);
- the effect on data (the right rows changed, no others);
- transactional behaviour (a failure halfway rolls everything back);
- permissions (who may execute it).

## Triggers

A trigger runs automatically on INSERT, UPDATE or DELETE. A common use is auditing:

<!-- run -->
```sql
CREATE TRIGGER trg_salary_history
AFTER UPDATE OF salary ON employees
FOR EACH ROW
WHEN NEW.salary <> OLD.salary
BEGIN
  INSERT INTO salaries_history (history_id, emp_id, salary, effective_date)
  VALUES ((SELECT MAX(history_id) + 1 FROM salaries_history), NEW.id, NEW.salary, '2025-01-15');
END;

UPDATE employees SET salary = 75000 WHERE id = 5;
UPDATE employees SET salary = 75000 WHERE id = 5;   -- no change: the trigger doesn't fire

SELECT emp_id, salary, effective_date
FROM salaries_history
WHERE emp_id = 5
ORDER BY effective_date;
```

| emp_id | salary | effective_date |
|---|---|---|
| 5 | 60000 | 2020-07-01 |
| 5 | 70000 | 2022-04-01 |
| 5 | 75000 | 2025-01-15 |

Testing triggers:
- The action fires exactly when it should (and not when the value is unchanged).
- It works for multi-row updates.
- It doesn't fail silently.
- It doesn't create recursion.

Triggers are "hidden logic", so they're easy to forget in test plans.

# Transactions and Concurrency

## Transactions in practice

```sql
BEGIN;                                                   -- START TRANSACTION in MySQL
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
-- if anything failed:  ROLLBACK;
COMMIT;
```

If the second UPDATE fails and the code still commits, or doesn't use a transaction at all, money disappears. Testers verify atomicity by forcing a failure in the middle — an invalid account, a killed connection, a mocked downstream error — and checking that **both** balances are unchanged.

## Concurrency problems

| Problem | What happens | Example |
|---|---|---|
| Dirty read | Reading another transaction's **uncommitted** change | A report shows a salary that's later rolled back |
| Non-repeatable read | The same row read twice in one transaction gives different values | Price changes between "view cart" and "checkout" |
| Phantom read | The same query returns new rows the second time | "Count of pending orders" changes mid-report |
| Lost update | Two transactions read, then both write; the first write is lost | Two admins edit the same employee; one edit disappears |

## Isolation levels

| Level | Dirty read | Non-repeatable read | Phantom read | Notes |
|---|---|---|---|---|
| READ UNCOMMITTED | Possible | Possible | Possible | Rarely used |
| READ COMMITTED | Prevented | Possible | Possible | Default in PostgreSQL, SQL Server, Oracle |
| REPEATABLE READ | Prevented | Prevented | Possible (InnoDB prevents most) | Default in MySQL InnoDB |
| SERIALIZABLE | Prevented | Prevented | Prevented | Safest, slowest; may abort transactions |

## Locks and deadlocks

- **Shared (read) locks** allow other readers; **exclusive (write) locks** block others.
- **Optimistic locking**: a `version` column. `UPDATE ... SET ..., version = version + 1 WHERE id = ? AND version = ?`. If 0 rows were updated, someone else changed the row, so you report a conflict instead of silently overwriting. Testing it: open the same record in two sessions, save both, and expect a conflict message on the second save.
- **Deadlock**: T1 locks row A and waits for B, while T2 locks B and waits for A. The database detects this and kills one transaction (MySQL error 1213, SQL Server error 1205). Applications should retry it.

> [!INTERVIEW] Concurrency scenario: "Two users book the last seat at the same moment." The test runs two parallel requests (two Playwright API contexts with `Promise.all`), then asserts that exactly one booking succeeded, the other got a clear 'sold out' or conflict error, and the database has one booking and seat count 0, never -1.

# Normalization

Normalization organises tables to reduce redundancy and avoid update anomalies.

## A badly designed table

| order_id | customer_name | customer_city | product | product_price | qty |
|---|---|---|---|---|---|
| 1 | Asha | Pune | Pen, Book | 10, 250 | 2, 1 |
| 2 | Asha | Pune | Bag | 800 | 1 |
| 3 | Ravi | Delhi | Pen | 10 | 5 |

Problems:
- multi-valued cells;
- customer data repeated, so changing Asha's city needs several updates (an update anomaly);
- a customer can't be stored without an order (an insert anomaly);
- deleting order 3 loses Ravi completely (a delete anomaly).

## Normal forms

| Form | Rule | Fix in the example |
|---|---|---|
| **1NF** | Atomic values: no lists or repeating groups; each row unique | One row per order line: (order_id, product) |
| **2NF** | 1NF + no partial dependency: non-key columns depend on the **whole** composite key | `product_price` depends only on product → move it to a `products` table |
| **3NF** | 2NF + no transitive dependency: non-key columns depend only on the key | `customer_city` depends on the customer, not the order → a `customers` table |
| **BCNF** | Every determinant is a candidate key (a stricter 3NF) | Rare edge cases with overlapping candidate keys |

```mermaid
erDiagram
  CUSTOMERS ||--o{ ORDERS : places
  ORDERS ||--|{ ORDER_LINES : contains
  PRODUCTS ||--o{ ORDER_LINES : "appears in"
  CUSTOMERS { int customer_id PK
    string name
    string city }
  ORDERS { int order_id PK
    int customer_id FK
    date order_date }
  ORDER_LINES { int order_id PK
    int product_id PK
    int qty
    decimal unit_price }
  PRODUCTS { int product_id PK
    string name
    decimal price }
```

> [!NOTE] `ORDER_LINES.unit_price` intentionally copies the price at the time of the order. That's not a normalization mistake: the price on an old invoice must not change when the catalogue price changes. Knowing when duplication is *correct* impresses interviewers.

**Denormalization** deliberately adds redundancy (summary columns, reporting tables) for read performance. The tester's job is then to verify that the copies stay in sync — e.g. that `orders.total` equals the sum of its lines.

<!-- run -->
```sql
-- a consistency check of the kind used after denormalization:
-- every project department must exist, and every assignment must point to real rows
SELECT 'assignment without employee' AS issue, COUNT(*) AS cnt
FROM employee_projects ep LEFT JOIN employees e ON e.id = ep.emp_id WHERE e.id IS NULL
UNION ALL
SELECT 'assignment without project', COUNT(*)
FROM employee_projects ep LEFT JOIN projects p ON p.project_id = ep.project_id WHERE p.project_id IS NULL
UNION ALL
SELECT 'project without department', COUNT(*)
FROM projects p LEFT JOIN departments d ON d.dept_id = p.dept_id WHERE d.dept_id IS NULL;
```

| issue | cnt |
|---|---|
| assignment without employee | 0 |
| assignment without project | 0 |
| project without department | 0 |

# Objects, Transactions and Design Question Bank

## Beginner

### Q1. What is a view?
A stored query that you select from like a table. It simplifies complex joins, restricts columns, and provides a stable interface.

### Q2. Primary key vs unique key?
Both enforce uniqueness. A primary key also forbids NULL, and there's one per table. You can have many unique keys, and they usually allow NULLs (SQL Server allows only one NULL per unique index).

### Q3. What is a foreign key?
A column that must match a key value in another table (or be NULL). It enforces referential integrity.

### Q4. What is an index, and what's its downside?
A sorted lookup structure that speeds up reads on the indexed columns. Downsides: slower writes and extra storage.

## Intermediate

### Q5. Clustered vs non-clustered index?
A clustered index defines the physical order of the rows (one per table). A non-clustered index is a separate structure with pointers to the rows (many per table).

### Q6. What is normalization? Explain 1NF, 2NF and 3NF briefly.
Organising data to remove redundancy and anomalies:
- 1NF: atomic values.
- 2NF: no dependency on part of a composite key.
- 3NF: no dependency on non-key columns.

### Q7. Stored procedure vs function?
A procedure is called on its own, can return several result sets and modify data. A function returns a value, is used inside queries, and usually can't modify data.

### Q8. What is a trigger, and why can triggers be risky?
Code that runs automatically on INSERT/UPDATE/DELETE. They're risky because they hide logic: side effects are invisible to application developers and testers, they can cascade, and they slow down bulk operations.

## Advanced

### Q9. Explain the isolation levels and the anomalies each prevents.
- READ UNCOMMITTED allows dirty reads.
- READ COMMITTED prevents dirty reads.
- REPEATABLE READ also prevents non-repeatable reads.
- SERIALIZABLE also prevents phantoms.

Higher isolation costs concurrency.

### Q10. What is a deadlock, and how should the application handle it?
Two transactions wait for each other's locks. The database aborts one as the deadlock victim. The application should catch the specific error and retry the transaction a limited number of times. Consistent lock ordering reduces deadlocks.

### Q11. What is optimistic locking, and how do you test it?
Concurrent edits are detected with a version or timestamp column checked in the UPDATE's WHERE clause. Test it by loading the same record in two sessions and saving both: the second save must get a conflict, not silently overwrite.

## Scenario-based

### Q12. Users report that a search page got slow after the data grew. What do you check from the database side?
- The query plan (`EXPLAIN`): look for full scans on large tables.
- Missing or unused indexes (functions on columns, leading wildcards).
- N+1 query patterns in the logs.
- Pagination with huge offsets.
- Lock waits.

Reproduce with production-like volumes in a performance environment.

### Q13. How would you test that deleting a department doesn't orphan employees?
Check the FK definition and its `ON DELETE` rule. Try deleting a department that has employees and expect it to be rejected (or the documented SET NULL / CASCADE behaviour). Then run an orphan check (LEFT JOIN, `WHERE parent IS NULL`) that returns 0 rows.

## Tricky

### Q14. Does a UNIQUE constraint allow multiple NULLs?
In PostgreSQL, MySQL, SQLite and Oracle: yes, because NULLs aren't considered equal. In SQL Server a unique constraint allows only one NULL (unless you use a filtered index). PostgreSQL 15+ can choose with `NULLS NOT DISTINCT`.

### Q15. Is a fully normalized design always best?
No. OLTP systems usually aim for 3NF. Reporting or analytics systems often denormalize (star schemas) for read speed. Some duplication is intentional, like the price on an order line.

## Follow-ups

> [!FOLLOWUP]
> - What's a covering index? An index containing every column a query needs, so the table isn't touched at all.
> - Can a view be updated? Simple single-table views often can. Complex ones (joins, aggregates) need INSTEAD OF triggers.
> - What does `ON DELETE CASCADE` risk? Accidentally deleting large amounts of related data. Test it deliberately.
