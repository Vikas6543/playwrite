# Joins

Data about one business fact is spread across tables: an employee's department name is in `departments`, their projects in `employee_projects`. Joins combine those rows.

## Join types at a glance

| Join | Returns | Typical use |
|---|---|---|
| `INNER JOIN` | Only rows with a match on both sides | Employees **with** a department |
| `LEFT JOIN` | All rows from the left table + matches (NULLs where there's no match) | All employees, department if any; "find missing" |
| `RIGHT JOIN` | All rows from the right table + matches | Same as LEFT with the tables swapped (rarely used) |
| `FULL OUTER JOIN` | All rows from both sides | Reconciliation: rows missing on either side |
| `CROSS JOIN` | Every combination (Cartesian product) | Test-data combinations: browsers × environments |
| Self join | A table joined to itself | Employee → manager |

## INNER JOIN

<!-- run -->
```sql
SELECT e.id, e.first_name, d.dept_name, d.location
FROM employees e
INNER JOIN departments d ON d.dept_id = e.dept_id
WHERE d.location = 'Mumbai'
ORDER BY e.id;
```

| id | first_name | dept_name | location |
|---|---|---|---|
| 7 | Kavya | HR | Mumbai |
| 12 | Suresh | Finance | Mumbai |
| 15 | Pooja | HR | Mumbai |

Divya (no department) can never appear in an inner join with departments, and neither can Marketing (no employees).

## LEFT JOIN and finding missing data

<!-- run -->
```sql
SELECT e.id, e.first_name, d.dept_name
FROM employees e
LEFT JOIN departments d ON d.dept_id = e.dept_id
WHERE e.id IN (12, 13, 14)
ORDER BY e.id;
```

| id | first_name | dept_name |
|---|---|---|
| 12 | Suresh | Finance |
| 13 | Divya | NULL |
| 14 | Karan | Engineering |

<!-- run -->
```sql
-- departments with no employees (anti-join)
SELECT d.dept_id, d.dept_name
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.dept_id
WHERE e.id IS NULL;
```

| dept_id | dept_name |
|---|---|
| 6 | Marketing |

> [!WARNING] A condition on the right table **in WHERE** turns a LEFT JOIN into an inner join: `LEFT JOIN projects p ON ... WHERE p.budget > 100000` drops employees with no project, because their `p.budget` is NULL. Put such filters in the **ON** clause if you want to keep the unmatched rows.

<!-- run -->
```sql
SELECT d.dept_name, COUNT(p.project_id) AS big_projects
FROM departments d
LEFT JOIN projects p
       ON p.dept_id = d.dept_id
      AND p.budget >= 300000          -- filter in ON: departments without big projects stay
GROUP BY d.dept_name
ORDER BY big_projects DESC, d.dept_name;
```

| dept_name | big_projects |
|---|---|
| Engineering | 2 |
| Sales | 1 |
| Finance | 0 |
| HR | 0 |
| Marketing | 0 |
| QA | 0 |

## FULL OUTER JOIN for reconciliation

<!-- run -->
```sql
-- employees vs departments: show both kinds of orphans (SQLite 3.39+, PostgreSQL, SQL Server, Oracle)
SELECT e.first_name, d.dept_name
FROM employees e
FULL OUTER JOIN departments d ON d.dept_id = e.dept_id
WHERE e.id IS NULL OR d.dept_id IS NULL;
```

| first_name | dept_name |
|---|---|
| Divya | NULL |
| NULL | Marketing |

MySQL has no FULL OUTER JOIN. Emulate it with `LEFT JOIN ... UNION ... RIGHT JOIN`.

> [!INTERVIEW] Data migration testing is a classic FULL OUTER JOIN use: join the old and new tables on the business key and select rows where either side is NULL (missing) or where the values differ (changed).

## Self join: employees and their managers

<!-- run -->
```sql
SELECT e.first_name AS employee, e.salary,
       m.first_name AS manager,  m.salary AS manager_salary
FROM employees e
JOIN employees m ON m.id = e.manager_id
WHERE e.salary > m.salary;
```

| employee | salary | manager | manager_salary |
|---|---|---|---|
| Meera | 90000 | Rohan | 85000 |
| Neha | 98000 | Priya | 95000 |

The classic "employees who earn more than their manager" question. Using `LEFT JOIN` instead would also list Anita, the CEO, who has no manager.

## Joining many tables

<!-- run -->
```sql
SELECT e.first_name, p.project_name, ep.role, d.dept_name AS project_dept
FROM employee_projects ep
JOIN employees   e ON e.id = ep.emp_id
JOIN projects    p ON p.project_id = ep.project_id
JOIN departments d ON d.dept_id = p.dept_id
WHERE e.dept_id <> p.dept_id            -- people working on another department's project
ORDER BY e.first_name, p.project_name;
```

| first_name | project_name | role | project_dept |
|---|---|---|---|
| Neha | CRM Integration | QA | Sales |
| Vikram | Test Automation Framework | Developer | QA |

## CROSS JOIN

<!-- run -->
```sql
WITH browsers(name) AS (VALUES ('chromium'), ('firefox'), ('webkit')),
     envs(name)     AS (VALUES ('qa'), ('staging'))
SELECT b.name AS browser, v.name AS env
FROM browsers b CROSS JOIN envs v
ORDER BY v.name, b.name;
```

| browser | env |
|---|---|
| chromium | qa |
| firefox | qa |
| webkit | qa |
| chromium | staging |
| firefox | staging |
| webkit | staging |

3 × 2 = 6 rows. An accidental cross join (a forgotten ON condition) multiplies rows and inflates totals, which is a typical reporting bug.

## Duplicate rows from joins: the "fan-out" bug

<!-- run -->
```sql
-- WRONG: salary counted once per project, so Vikram and Neha are counted twice
SELECT SUM(e.salary) AS wrong_total
FROM employees e
JOIN employee_projects ep ON ep.emp_id = e.id
WHERE e.dept_id = 2 OR e.id = 4;
```

| wrong_total |
|---|
| 623000 |

<!-- run -->
```sql
-- RIGHT: decide the grain first; check membership with EXISTS
SELECT SUM(e.salary) AS right_total
FROM employees e
WHERE (e.dept_id = 2 OR e.id = 4)
  AND EXISTS (SELECT 1 FROM employee_projects ep WHERE ep.emp_id = e.id);
```

| right_total |
|---|
| 430000 |

When a total on a report is "a bit too high", suspect a one-to-many join.

# Set Operations

| Operator | Returns | Duplicates |
|---|---|---|
| `UNION` | Rows from either query | Removed |
| `UNION ALL` | Rows from either query | Kept (faster) |
| `INTERSECT` | Rows in both | Removed |
| `EXCEPT` (`MINUS` in Oracle) | Rows in the first but not the second | Removed |

The queries must return the same number of columns with compatible types. Column names come from the first query.

<!-- run -->
```sql
-- cities where we have employees OR departments
SELECT city AS place FROM employees WHERE city IS NOT NULL
UNION
SELECT location FROM departments
ORDER BY place;
```

| place |
|---|
| Bengaluru |
| Delhi |
| Hyderabad |
| Mumbai |
| Pune |

<!-- run -->
```sql
-- department locations that have no employee living there
SELECT location FROM departments
EXCEPT
SELECT city FROM employees;
```

| location |
|---|
| Hyderabad |

<!-- run -->
```sql
-- employees who are both a manager and on a project
SELECT manager_id AS emp_id FROM employees WHERE manager_id IS NOT NULL
INTERSECT
SELECT emp_id FROM employee_projects
ORDER BY emp_id;
```

| emp_id |
|---|
| 2 |
| 3 |
| 7 |
| 8 |

> [!TIP] `EXCEPT` is a powerful testing tool: `SELECT ... FROM expected EXCEPT SELECT ... FROM actual` returns the missing rows, and swapping the queries returns the unexpected ones. Two empty results mean the data sets are equal.

# Subqueries and CTEs

## Scalar and multi-row subqueries

<!-- run -->
```sql
-- employees earning above the company average
SELECT first_name, salary
FROM employees
WHERE salary > (SELECT AVG(salary) FROM employees)
ORDER BY salary DESC;
```

| first_name | salary |
|---|---|
| Anita | 150000 |
| Rahul | 120000 |
| Neha | 98000 |
| Priya | 95000 |
| Vikram | 95000 |
| Meera | 90000 |
| Rohan | 85000 |

<!-- run -->
```sql
-- employees working on any project of the Engineering department
SELECT first_name
FROM employees
WHERE id IN (SELECT ep.emp_id
             FROM employee_projects ep
             JOIN projects p ON p.project_id = ep.project_id
             WHERE p.dept_id = 1)
ORDER BY first_name;
```

| first_name |
|---|
| Karan |
| Rahul |
| Vikram |

## Correlated subqueries

A correlated subquery references the outer row, so it's evaluated (logically) once per outer row.

<!-- run -->
```sql
-- employees earning more than their own department's average
SELECT e.first_name, e.dept_id, e.salary
FROM employees e
WHERE e.salary > (SELECT AVG(x.salary) FROM employees x WHERE x.dept_id = e.dept_id)
ORDER BY e.dept_id, e.salary DESC;
```

| first_name | dept_id | salary |
|---|---|---|
| Anita | 1 | 150000 |
| Rahul | 1 | 120000 |
| Neha | 2 | 98000 |
| Priya | 2 | 95000 |
| Kavya | 3 | 65000 |
| Meera | 4 | 90000 |
| Rohan | 4 | 85000 |

## EXISTS and NOT EXISTS

<!-- run -->
```sql
-- employees not assigned to any project
SELECT e.id, e.first_name
FROM employees e
WHERE NOT EXISTS (SELECT 1 FROM employee_projects ep WHERE ep.emp_id = e.id)
ORDER BY e.id;
```

| id | first_name |
|---|---|
| 1 | Anita |
| 12 | Suresh |
| 13 | Divya |

IN compared with EXISTS:

| | `IN` / `NOT IN` | `EXISTS` / `NOT EXISTS` |
|---|---|---|
| Checks | Value membership in a list | Whether any row exists |
| NULL in the subquery | `NOT IN` returns **no rows** | Unaffected |
| Stops early | Implementation-dependent | Yes, at the first match |
| Recommendation | Fine for small fixed lists | Prefer for "has / hasn't any" checks |

## Derived tables and CTEs

<!-- run -->
```sql
WITH dept_stats AS (
  SELECT dept_id, COUNT(*) AS headcount, AVG(salary) AS avg_salary
  FROM employees
  WHERE dept_id IS NOT NULL
  GROUP BY dept_id
)
SELECT d.dept_name, s.headcount, ROUND(s.avg_salary, 2) AS avg_salary
FROM dept_stats s
JOIN departments d ON d.dept_id = s.dept_id
WHERE s.avg_salary > (SELECT AVG(avg_salary) FROM dept_stats)
ORDER BY s.avg_salary DESC;
```

| dept_name | headcount | avg_salary |
|---|---|---|
| Engineering | 4 | 109250.00 |
| QA | 4 | 83750.00 |

A CTE (`WITH name AS (...)`) names a subquery so you can read the query top-down and reuse it. It makes long validation queries much easier to review.

## Recursive CTE: walking the org chart

<!-- run -->
```sql
WITH RECURSIVE chain(id, first_name, manager_id, level, path) AS (
  SELECT id, first_name, manager_id, 0, first_name
  FROM employees
  WHERE manager_id IS NULL                       -- anchor: the CEO
  UNION ALL
  SELECT e.id, e.first_name, e.manager_id, c.level + 1, c.path || ' > ' || e.first_name
  FROM employees e
  JOIN chain c ON e.manager_id = c.id            -- recursive step: direct reports
)
SELECT level, first_name, path
FROM chain
WHERE path LIKE 'Anita > Priya%' OR level = 0
ORDER BY level, first_name;
```

| level | first_name | path |
|---|---|---|
| 0 | Anita | Anita |
| 1 | Priya | Anita > Priya |
| 2 | Arjun | Anita > Priya > Arjun |
| 2 | Neha | Anita > Priya > Neha |
| 2 | Sneha | Anita > Priya > Sneha |

A recursive CTE has an **anchor** query and a **recursive** query joined by `UNION ALL`. It repeats until the recursive part returns no new rows. Uses: org charts, category trees, bill of materials, generating date series for tests. SQL Server and Oracle write `WITH` without `RECURSIVE`.

# Window Functions

A window function calculates across a set of rows related to the current row **without collapsing them** (unlike GROUP BY).

```sql
function_name(...) OVER (
  PARTITION BY column   -- restart the calculation for each group
  ORDER BY column       -- order inside the window
  ROWS BETWEEN ...      -- optional frame
)
```

## ROW_NUMBER, RANK, DENSE_RANK

<!-- run -->
```sql
SELECT first_name, salary,
       ROW_NUMBER() OVER (ORDER BY salary DESC) AS row_num,
       RANK()       OVER (ORDER BY salary DESC) AS rnk,
       DENSE_RANK() OVER (ORDER BY salary DESC) AS dense_rnk
FROM employees
WHERE salary >= 90000
ORDER BY salary DESC, first_name;
```

| first_name | salary | row_num | rnk | dense_rnk |
|---|---|---|---|---|
| Anita | 150000 | 1 | 1 | 1 |
| Rahul | 120000 | 2 | 2 | 2 |
| Neha | 98000 | 3 | 3 | 3 |
| Priya | 95000 | 4 | 4 | 4 |
| Vikram | 95000 | 5 | 4 | 4 |
| Meera | 90000 | 6 | 6 | 5 |

How the three functions treat the tie:

| Function | Ties (Priya and Vikram, 95000) | Next value after the tie |
|---|---|---|
| `ROW_NUMBER` | Different numbers, 4 and 5 (arbitrary order unless you add a tie-breaker) | Continues: 6 |
| `RANK` | Same rank (4, 4) | **Skips**: 6 |
| `DENSE_RANK` | Same rank (4, 4) | No gap: 5 |

## Top N per group

<!-- run -->
```sql
WITH ranked AS (
  SELECT dept_id, first_name, salary,
         DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk
  FROM employees
  WHERE dept_id IS NOT NULL
)
SELECT dept_id, first_name, salary, rnk
FROM ranked
WHERE rnk <= 2
ORDER BY dept_id, rnk, first_name;
```

| dept_id | first_name | salary | rnk |
|---|---|---|---|
| 1 | Anita | 150000 | 1 |
| 1 | Rahul | 120000 | 2 |
| 2 | Neha | 98000 | 1 |
| 2 | Priya | 95000 | 2 |
| 3 | Kavya | 65000 | 1 |
| 3 | Pooja | 50000 | 2 |
| 4 | Meera | 90000 | 1 |
| 4 | Rohan | 85000 | 2 |
| 5 | Suresh | 78000 | 1 |

You can't filter on a window function in WHERE (it's computed after WHERE), so wrap it in a CTE or subquery.

## Aggregates as window functions

<!-- run -->
```sql
SELECT first_name, dept_id, salary,
       SUM(salary) OVER (PARTITION BY dept_id)                   AS dept_total,
       ROUND(100.0 * salary / SUM(salary) OVER (PARTITION BY dept_id), 1) AS pct_of_dept,
       salary - ROUND(AVG(salary) OVER (PARTITION BY dept_id))   AS diff_from_avg
FROM employees
WHERE dept_id = 2
ORDER BY salary DESC;
```

| first_name | dept_id | salary | dept_total | pct_of_dept | diff_from_avg |
|---|---|---|---|---|---|
| Neha | 2 | 98000 | 335000 | 29.30 | 14250.00 |
| Priya | 2 | 95000 | 335000 | 28.40 | 11250.00 |
| Arjun | 2 | 72000 | 335000 | 21.50 | -11750.00 |
| Sneha | 2 | 70000 | 335000 | 20.90 | -13750.00 |

## Running totals and moving averages

<!-- run -->
```sql
SELECT first_name, hire_date, salary,
       SUM(salary) OVER (ORDER BY hire_date
                         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_payroll
FROM employees
WHERE dept_id = 1
ORDER BY hire_date;
```

| first_name | hire_date | salary | running_payroll |
|---|---|---|---|
| Anita | 2015-04-01 | 150000 | 150000 |
| Rahul | 2017-06-15 | 120000 | 270000 |
| Vikram | 2019-03-20 | 95000 | 365000 |
| Karan | 2024-11-20 | 72000 | 437000 |

## LAG and LEAD: comparing with the previous row

<!-- run -->
```sql
SELECT emp_id, effective_date, salary,
       LAG(salary) OVER (PARTITION BY emp_id ORDER BY effective_date) AS previous_salary,
       salary - LAG(salary) OVER (PARTITION BY emp_id ORDER BY effective_date) AS change
FROM salaries_history
WHERE emp_id IN (9, 10)
ORDER BY emp_id, effective_date;
```

| emp_id | effective_date | salary | previous_salary | change |
|---|---|---|---|---|
| 9 | 2022-05-10 | 80000 | NULL | NULL |
| 9 | 2024-04-01 | 90000 | 80000 | 10000 |
| 10 | 2023-01-09 | 62000 | NULL | NULL |
| 10 | 2024-04-01 | 60000 | 62000 | -2000 |

Amit (10) shows a change of **-2000**: a pay cut. A data-quality check such as `WHERE change < 0` finds anomalies like this automatically.

| Function | Returns |
|---|---|
| `LAG(col, n, default)` / `LEAD(col, n, default)` | Value from n rows before / after |
| `FIRST_VALUE(col)` / `LAST_VALUE(col)` | First / last value in the frame (mind the default frame for LAST_VALUE) |
| `NTILE(n)` | Splits the rows into n buckets (quartiles etc.) |
| `PERCENT_RANK()`, `CUME_DIST()` | Relative position |

# Joins, Subqueries and Windows Question Bank

## Beginner

### Q1. Difference between INNER JOIN and LEFT JOIN?
INNER returns only matching rows. LEFT returns all rows from the left table, with NULLs in the right table's columns where there's no match.

### Q2. How do you find employees without a department?
`WHERE dept_id IS NULL`, or more generally a LEFT JOIN to departments with `WHERE d.dept_id IS NULL`. The join version also catches dept_ids that don't exist in `departments` (orphans), if there's no foreign key.

### Q3. UNION vs UNION ALL?
UNION removes duplicates (sorting or hashing cost). UNION ALL keeps all rows and is faster. Use UNION ALL when duplicates are impossible or wanted.

### Q4. What is a self join?
Joining a table to itself with aliases, e.g. `employees e JOIN employees m ON m.id = e.manager_id` to compare employees with their managers.

## Intermediate

### Q5. Why do totals sometimes come out too high after a join?
One-to-many joins repeat the parent row once per child (fan-out), so summing parent columns double-counts. Aggregate at the right grain first (a subquery or CTE), or use EXISTS for membership checks.

### Q6. Why can a LEFT JOIN behave like an INNER JOIN?
A WHERE condition on a right-table column rejects the NULL rows produced for non-matches. Move the condition to ON, or explicitly allow NULLs.

### Q7. RANK vs DENSE_RANK vs ROW_NUMBER?
With ties: ROW_NUMBER gives unique numbers, RANK gives equal ranks and then skips, DENSE_RANK gives equal ranks without gaps. "Nth highest distinct salary" questions need DENSE_RANK.

### Q8. What is a correlated subquery?
A subquery that references columns of the outer query, so it's logically evaluated per outer row — e.g. comparing each employee with their own department's average.

### Q9. EXISTS vs IN?
EXISTS checks whether any row matches and is safe with NULLs. `NOT IN` returns nothing if the subquery yields a NULL. Modern optimizers often produce the same plan for IN and EXISTS; the NULL behaviour is the real difference.

## Advanced

### Q10. Write a query for the top 2 earners in each department.
Rank with `DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC)` in a CTE, then filter `rnk <= 2` (see above).

### Q11. How does a recursive CTE work, and how do you prevent infinite loops?
An anchor query produces the starting rows. The recursive part joins back to the CTE and repeats until it adds no rows. Cycles in the data (A manages B, B manages A) loop forever. Guard against this with a level limit (`WHERE level < 20`), track the path and stop on repeats, or use the database's `MAXRECURSION` / `CYCLE` options.

### Q12. How would you detect salary decreases in a history table?
`LAG(salary) OVER (PARTITION BY emp_id ORDER BY effective_date)`, then filter rows where `salary < previous_salary`.

## Scenario-based

### Q13. After a data migration, how do you prove that all customers were copied correctly?
- Compare counts first.
- Then run a FULL OUTER JOIN on the business key: rows NULL on one side are missing or extra.
- Compare the important columns for matched rows (or a hash of them).
- `EXCEPT` in both directions is a compact alternative.
- Check constraints, NULL handling and character encoding on a sample.

### Q14. A "Projects per department" report doesn't show departments with zero projects. What's the fix, and how do you test it?
Use a LEFT JOIN from `departments` to `projects` and `COUNT(p.project_id)`. In the test data, include a department with no projects (like Marketing), and assert that it appears with 0.

## Tricky

### Q15. What happens if you forget the ON clause in a join?
Depending on the database, it's a syntax error, or (with comma joins and no WHERE) a Cartesian product — rows multiply and totals explode.

### Q16. Can you use a window function in WHERE?
No. Window functions are computed after WHERE (in the SELECT phase). Wrap the query in a CTE or subquery and filter outside. Some databases (Snowflake, BigQuery, DuckDB) offer `QUALIFY` for this.

### Q17. Does `ROW_NUMBER() OVER (ORDER BY salary DESC)` give a stable result for tied salaries?
No. Tied rows can be numbered in any order. Add a unique tie-breaker (`ORDER BY salary DESC, id`).

## Follow-ups

> [!FOLLOWUP]
> - What's the difference between a subquery and a CTE? Mainly readability and reuse. Some databases materialise CTEs, which can affect performance.
> - What is a semi-join / anti-join? EXISTS / NOT EXISTS patterns: return rows from one table based on whether matches exist in another.
> - What's the default window frame with ORDER BY? `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, which is why `LAST_VALUE` often surprises people.
