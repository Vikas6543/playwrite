# Querying Data with SELECT

## The shape of a SELECT statement

```sql
SELECT   column list, expressions, aggregates
FROM     table(s) and joins
WHERE    row filter (before grouping)
GROUP BY grouping columns
HAVING   group filter (after grouping)
ORDER BY sort columns
LIMIT    number of rows / OFFSET rows to skip
```

## Logical order of execution

SQL is written in one order but **evaluated** in another. This explains many interview "why doesn't this work?" questions.

```mermaid
flowchart TB
  F["1 FROM and JOIN: build the row set"] --> W["2 WHERE: filter rows"]
  W --> G["3 GROUP BY: form groups"]
  G --> H["4 HAVING: filter groups"]
  H --> S["5 SELECT: compute columns and aliases"]
  S --> D["6 DISTINCT: remove duplicates"]
  D --> O["7 ORDER BY: sort (aliases allowed)"]
  O --> L["8 LIMIT / OFFSET: cut the result"]
```

| Consequence | Example |
|---|---|
| A column alias can't be used in WHERE | `SELECT salary*12 AS annual ... WHERE annual > 1000000` fails in standard SQL; repeat the expression or use a subquery |
| Aggregates can't be used in WHERE | `WHERE COUNT(*) > 2` is invalid; use HAVING |
| ORDER BY can use aliases | `ORDER BY annual DESC` works |
| LIMIT applies last | "Top 3" needs ORDER BY first, or the 3 rows are arbitrary |

> [!NOTE] MySQL and SQLite are lenient and allow aliases in some places (e.g. HAVING) where standard SQL, PostgreSQL or SQL Server don't. Write the portable form in interviews.

## Selecting columns and expressions

<!-- run -->
```sql
SELECT first_name || ' ' || last_name AS full_name,
       salary,
       salary * 12 AS annual_salary,
       ROUND(salary * 1.10) AS after_10pct_raise
FROM employees
WHERE dept_id = 2
ORDER BY salary DESC;
```

| full_name | salary | annual_salary | after_10pct_raise |
|---|---|---|---|
| Neha Gupta | 98000 | 1176000 | 107800.00 |
| Priya Nair | 95000 | 1140000 | 104500.00 |
| Arjun Mehta | 72000 | 864000 | 79200.00 |
| Sneha Patil | 70000 | 840000 | 77000.00 |

String concatenation differs by database: `||` in SQLite, PostgreSQL and Oracle; `CONCAT(a, b)` in MySQL and SQL Server (`+` in SQL Server too).

> [!WARNING] Avoid `SELECT *` in automation queries. If someone adds a column, the result shape changes and tests that read by position break. Name the columns you check.

## WHERE: filtering rows

| Operator | Example | Meaning |
|---|---|---|
| `=`, `<>` / `!=`, `<`, `>`, `<=`, `>=` | `salary >= 90000` | Comparison |
| `AND`, `OR`, `NOT` | `dept_id = 2 AND salary > 70000` | Logic (AND binds tighter than OR, so use parentheses) |
| `BETWEEN a AND b` | `salary BETWEEN 70000 AND 90000` | **Inclusive** on both ends |
| `IN (...)` | `city IN ('Pune', 'Delhi')` | Matches any value in the list |
| `LIKE` | `email LIKE '%@hrcorp.com'` | Pattern: `%` any characters, `_` exactly one |
| `IS NULL`, `IS NOT NULL` | `dept_id IS NULL` | The only correct NULL test |

<!-- run -->
```sql
SELECT id, first_name, salary, city
FROM employees
WHERE (city = 'Pune' OR city = 'Delhi')
  AND salary BETWEEN 70000 AND 95000
ORDER BY salary DESC, id;
```

| id | first_name | salary | city |
|---|---|---|---|
| 3 | Priya | 95000 | Pune |
| 9 | Meera | 90000 | Delhi |
| 8 | Rohan | 85000 | Delhi |
| 6 | Arjun | 72000 | Pune |
| 5 | Sneha | 70000 | Pune |

<!-- run -->
```sql
SELECT id, first_name, last_name
FROM employees
WHERE first_name LIKE 'A%'          -- starts with A
   OR last_name  LIKE '_a%'         -- second letter is a
ORDER BY id;
```

| id | first_name | last_name |
|---|---|---|
| 1 | Anita | Sharma |
| 3 | Priya | Nair |
| 5 | Sneha | Patil |
| 6 | Arjun | Mehta |
| 8 | Rohan | Das |
| 10 | Amit | Kumar |
| 12 | Suresh | Rao |
| 14 | Karan | Malhotra |

> [!TIP] `LIKE` is case-insensitive for ASCII letters in SQLite and in MySQL with the default collations, but **case-sensitive** in PostgreSQL (use `ILIKE` there) and depends on collation in SQL Server. Ask which database the company uses before relying on it.

## NULL: the most common source of SQL bugs

NULL means "unknown" or "missing". Any comparison with NULL gives **UNKNOWN**, which WHERE treats as false.

<!-- run -->
```sql
SELECT
  (SELECT COUNT(*) FROM employees)                       AS total,
  (SELECT COUNT(*) FROM employees WHERE dept_id = NULL)  AS eq_null_wrong,
  (SELECT COUNT(*) FROM employees WHERE dept_id IS NULL) AS is_null_right,
  (SELECT COUNT(*) FROM employees WHERE city <> 'Pune')  AS not_pune,
  (SELECT COUNT(*) FROM employees WHERE city <> 'Pune' OR city IS NULL) AS not_pune_incl_null;
```

| total | eq_null_wrong | is_null_right | not_pune | not_pune_incl_null |
|---|---|---|---|---|
| 15 | 0 | 1 | 9 | 10 |

`= NULL` matches nothing. And `city <> 'Pune'` silently drops Pooja, whose city is NULL. A report that says "employees not in Pune: 9" while the real answer is 10 is exactly the kind of bug testers catch.

| Expression | Result |
|---|---|
| `NULL = NULL` | UNKNOWN (not true!) |
| `NULL <> 5` | UNKNOWN |
| `NULL + 100` | NULL |
| `COUNT(*)` | Counts rows, NULLs included |
| `COUNT(column)`, `SUM`, `AVG`, `MIN`, `MAX` | Ignore NULLs |
| `NOT IN (list containing NULL)` | Never true, so it returns no rows (see the Tricky questions) |

<!-- run -->
```sql
SELECT id, first_name,
       COALESCE(city, 'Not provided')        AS city,
       COALESCE(CAST(dept_id AS TEXT), 'Unassigned') AS dept,
       NULLIF(manager_id, 1)                 AS manager_unless_anita
FROM employees
WHERE id IN (1, 13, 15);
```

| id | first_name | city | dept | manager_unless_anita |
|---|---|---|---|---|
| 1 | Anita | Bengaluru | 1 | NULL |
| 13 | Divya | Pune | Unassigned | 7 |
| 15 | Pooja | Not provided | 3 | 7 |

The NULL-handling functions:

| Function | Purpose | Dialect equivalents |
|---|---|---|
| `COALESCE(a, b, ...)` | First non-NULL value | Standard; also `IFNULL` (MySQL, SQLite), `ISNULL` (SQL Server), `NVL` (Oracle) |
| `NULLIF(a, b)` | NULL if a = b, else a | Standard; handy to avoid division by zero: `x / NULLIF(y, 0)` |

## ORDER BY, LIMIT and pagination

<!-- run -->
```sql
SELECT id, first_name, salary
FROM employees
ORDER BY salary DESC, id ASC
LIMIT 5 OFFSET 0;      -- page 1 of size 5; page 2 = OFFSET 5
```

| id | first_name | salary |
|---|---|---|
| 1 | Anita | 150000 |
| 2 | Rahul | 120000 |
| 11 | Neha | 98000 |
| 3 | Priya | 95000 |
| 4 | Vikram | 95000 |

The same query in other databases:

| Database | First N rows | Paging |
|---|---|---|
| MySQL, PostgreSQL, SQLite | `LIMIT 5` | `LIMIT 5 OFFSET 10` |
| SQL Server | `SELECT TOP 5 ...` | `ORDER BY ... OFFSET 10 ROWS FETCH NEXT 5 ROWS ONLY` |
| Oracle 12c+ | `FETCH FIRST 5 ROWS ONLY` | `OFFSET 10 ROWS FETCH NEXT 5 ROWS ONLY` |

> [!INTERVIEW] Pagination testing: "Sorting must be **deterministic**. If two rows have the same salary and the ORDER BY has no tie-breaker (such as `id`), the database may return them in a different order on each page, so a row can appear on two pages or none. I always check that the API's ORDER BY includes a unique column."

## DISTINCT

<!-- run -->
```sql
SELECT DISTINCT city
FROM employees
ORDER BY city;
```

| city |
|---|
| NULL |
| Bengaluru |
| Delhi |
| Mumbai |
| Pune |

NULL appears once in DISTINCT results, and it sorts **first** in ascending order in SQLite, MySQL and SQL Server, but **last** in PostgreSQL and Oracle (use `NULLS FIRST/LAST` there to control it).

## CASE: conditional logic

<!-- run -->
```sql
SELECT first_name, salary,
       CASE
         WHEN salary >= 100000 THEN 'Senior band'
         WHEN salary >= 75000  THEN 'Mid band'
         ELSE 'Junior band'
       END AS band
FROM employees
WHERE dept_id IN (1, 2)
ORDER BY salary DESC, first_name;
```

| first_name | salary | band |
|---|---|---|
| Anita | 150000 | Senior band |
| Rahul | 120000 | Senior band |
| Neha | 98000 | Mid band |
| Priya | 95000 | Mid band |
| Vikram | 95000 | Mid band |
| Arjun | 72000 | Junior band |
| Karan | 72000 | Junior band |
| Sneha | 70000 | Junior band |

CASE stops at the **first** matching WHEN, so the order of conditions matters. Without ELSE, unmatched rows get NULL.

# Aggregates, GROUP BY and HAVING

## Aggregate functions

<!-- run -->
```sql
SELECT COUNT(*)            AS employees,
       COUNT(dept_id)      AS with_dept,
       COUNT(DISTINCT city) AS cities,
       SUM(salary)         AS payroll,
       ROUND(AVG(salary), 2) AS avg_salary,
       MIN(hire_date)      AS first_hire,
       MAX(salary)         AS top_salary
FROM employees;
```

| employees | with_dept | cities | payroll | avg_salary | first_hire | top_salary |
|---|---|---|---|---|---|---|
| 15 | 14 | 4 | 1255000 | 83666.67 | 2015-04-01 | 150000 |

`COUNT(*)` counts 15 rows, `COUNT(dept_id)` skips Divya's NULL, and `COUNT(DISTINCT city)` skips Pooja's NULL city.

## GROUP BY

<!-- run -->
```sql
SELECT dept_id,
       COUNT(*)              AS headcount,
       SUM(salary)           AS total_salary,
       ROUND(AVG(salary), 2) AS avg_salary,
       MAX(salary)           AS max_salary
FROM employees
GROUP BY dept_id
ORDER BY dept_id;
```

| dept_id | headcount | total_salary | avg_salary | max_salary |
|---|---|---|---|---|
| NULL | 1 | 55000 | 55000.00 | 55000 |
| 1 | 4 | 437000 | 109250.00 | 150000 |
| 2 | 4 | 335000 | 83750.00 | 98000 |
| 3 | 2 | 115000 | 57500.00 | 65000 |
| 4 | 3 | 235000 | 78333.33 | 90000 |
| 5 | 1 | 78000 | 78000.00 | 78000 |

NULL forms its own group (Divya). The rule: every selected column must either be in GROUP BY or be inside an aggregate.

> [!WARNING] `SELECT dept_id, first_name, COUNT(*) FROM employees GROUP BY dept_id` is an error in PostgreSQL, SQL Server, Oracle and MySQL with `ONLY_FULL_GROUP_BY` (the default since 5.7). SQLite and old MySQL return an arbitrary `first_name` from the group, which is a silent bug.

## HAVING vs WHERE

<!-- run -->
```sql
SELECT dept_id, COUNT(*) AS headcount, ROUND(AVG(salary), 2) AS avg_salary
FROM employees
WHERE hire_date >= '2018-01-01'        -- rows: only people hired since 2018
GROUP BY dept_id
HAVING COUNT(*) >= 2                   -- groups: only departments with 2+ such people
ORDER BY headcount DESC, dept_id;
```

| dept_id | headcount | avg_salary |
|---|---|---|
| 2 | 4 | 83750.00 |
| 4 | 3 | 78333.33 |
| 1 | 2 | 83500.00 |
| 3 | 2 | 57500.00 |

WHERE and HAVING compared:

| | WHERE | HAVING |
|---|---|---|
| Filters | Individual rows | Groups |
| Runs | Before grouping | After grouping |
| Can use aggregates | No | Yes |
| Performance | Filters early, using indexes | Prefer WHERE for row-level conditions |

## Grouping by more than one column, and by expressions

<!-- run -->
```sql
SELECT substr(hire_date, 1, 4) AS hire_year,
       COUNT(*) AS hires
FROM employees
GROUP BY substr(hire_date, 1, 4)
HAVING COUNT(*) > 1
ORDER BY hire_year;
```

| hire_year | hires |
|---|---|
| 2018 | 2 |
| 2019 | 2 |
| 2021 | 2 |
| 2024 | 3 |

`substr` extracts the year in SQLite. Other databases use `EXTRACT(YEAR FROM hire_date)` (PostgreSQL, MySQL, Oracle) or `YEAR(hire_date)` (MySQL, SQL Server).

<!-- run -->
```sql
SELECT p.project_name,
       ep.role,
       COUNT(*)              AS people,
       SUM(ep.hours_per_week) AS weekly_hours
FROM employee_projects ep
JOIN projects p ON p.project_id = ep.project_id
GROUP BY p.project_name, ep.role
ORDER BY p.project_name, ep.role;
```

| project_name | role | people | weekly_hours |
|---|---|---|---|
| CRM Integration | Consultant | 2 | 80 |
| CRM Integration | Lead | 1 | 10 |
| CRM Integration | QA | 1 | 5 |
| Payroll Revamp | Developer | 2 | 70 |
| Payroll Revamp | Lead | 1 | 20 |
| Recruitment Portal | Analyst | 1 | 30 |
| Recruitment Portal | Lead | 1 | 20 |
| Test Automation Framework | Developer | 1 | 10 |
| Test Automation Framework | Lead | 1 | 15 |
| Test Automation Framework | SDET | 3 | 115 |

## Conditional aggregation (pivot-style reports)

<!-- run -->
```sql
SELECT d.dept_name,
       SUM(CASE WHEN e.salary >= 90000 THEN 1 ELSE 0 END) AS earning_90k_plus,
       SUM(CASE WHEN e.salary <  90000 THEN 1 ELSE 0 END) AS earning_below_90k,
       COUNT(e.id) AS total
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.dept_id
GROUP BY d.dept_name
ORDER BY total DESC, d.dept_name;
```

| dept_name | earning_90k_plus | earning_below_90k | total |
|---|---|---|---|
| Engineering | 3 | 1 | 4 |
| QA | 2 | 2 | 4 |
| Sales | 1 | 2 | 3 |
| HR | 0 | 2 | 2 |
| Finance | 0 | 1 | 1 |
| Marketing | 0 | 0 | 0 |

This is how a dashboard tile such as "employees by salary band per department" is usually computed. To test the dashboard, you run the same query and compare it with the numbers on the screen. Marketing shows 0 because of the LEFT JOIN (next chapter). With an inner join it would disappear from the report.

# Querying and Grouping Question Bank

## Beginner

### Q1. What is the difference between WHERE and HAVING?
WHERE filters rows before grouping and can't use aggregates. HAVING filters groups after GROUP BY and can use aggregates such as `COUNT(*) > 2`.

### Q2. How do you find rows where a column is empty (NULL)?
`WHERE column IS NULL`. `= NULL` never matches, because comparisons with NULL are unknown. If empty strings also count as "empty", use `WHERE column IS NULL OR column = ''`.

### Q3. What does `BETWEEN 70000 AND 90000` include?
Both boundaries: 70000 and 90000 are included. For dates with times, `BETWEEN '2024-01-01' AND '2024-01-31'` misses times later on the 31st. Use `>= '2024-01-01' AND < '2024-02-01'`.

### Q4. Difference between `COUNT(*)`, `COUNT(column)` and `COUNT(DISTINCT column)`?
`COUNT(*)` counts all rows. `COUNT(column)` counts non-NULL values. `COUNT(DISTINCT column)` counts unique non-NULL values. In our data they give 15, 14 (dept_id) and 4 (cities).

### Q5. How do you sort by salary from highest to lowest, with names alphabetically for ties?
`ORDER BY salary DESC, first_name ASC`.

## Intermediate

### Q6. Why can't you use a column alias in WHERE?
WHERE is evaluated before SELECT, so the alias doesn't exist yet. Repeat the expression, wrap the query in a subquery or CTE, or (MySQL only) use HAVING.

### Q7. How do you implement pagination, and what can go wrong?
`ORDER BY <unique sort key> LIMIT size OFFSET (page-1)*size`. What can go wrong:
- A non-unique sort makes rows jump between pages.
- Rows inserted or deleted between page requests shift the results.
- Large offsets are slow.

Keyset pagination (`WHERE id > last_seen_id ORDER BY id LIMIT 20`) avoids the last two problems.

### Q8. What does COALESCE do? Give a testing use.
It returns the first non-NULL argument. In tests, it normalises NULLs when comparing the DB with the UI — e.g. the UI shows "Not provided" for a NULL city, so the query uses `COALESCE(city, 'Not provided')`.

### Q9. How do you count employees per department, including departments with zero employees?
`SELECT d.dept_name, COUNT(e.id) FROM departments d LEFT JOIN employees e ON e.dept_id = d.dept_id GROUP BY d.dept_name`. Count a column from the right table, not `*`, or empty departments show 1.

## Advanced

### Q10. Explain the logical order of execution of a SELECT.
FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT. It explains alias visibility, why aggregates belong in HAVING, and why LIMIT without ORDER BY is non-deterministic.

### Q11. What is conditional aggregation?
Aggregates over CASE expressions, e.g. `SUM(CASE WHEN status='FAILED' THEN 1 ELSE 0 END)`. It produces several counts in one pass — pivot-style reports. PostgreSQL also supports `COUNT(*) FILTER (WHERE ...)`.

## Scenario-based

### Q12. A dashboard shows "Average salary in QA: 83,750", but the business says it should be higher. How do you investigate with SQL?
1. Reproduce: `SELECT AVG(salary) FROM employees WHERE dept_id = 2`.
2. Check which rows were included (should inactive or contract staff count?), and whether NULL salaries or duplicate rows from a join inflate or deflate the result.
3. Check whether the dashboard uses salary history instead of current salary, and whether rounding happens before or after averaging.

Comparing the row-level data with the business rule usually finds the bug.

### Q13. A report says "Employees outside Pune: 9", but the HR team counts 10. Likely cause?
`WHERE city <> 'Pune'` excludes rows where city is NULL. Use `WHERE city <> 'Pune' OR city IS NULL` (or `COALESCE(city, '') <> 'Pune'`), and confirm with the business whether unknown cities should be included.

## Tricky

### Q14. What does `SELECT COUNT(*) FROM employees WHERE dept_id NOT IN (1, NULL)` return?
0. `NOT IN` with a NULL in the list turns every comparison into UNKNOWN, so nothing matches. Remove NULLs from the list or subquery, or use `NOT EXISTS`.

### Q15. Is `SELECT ... LIMIT 3` without ORDER BY guaranteed to return the same rows each time?
No. Without ORDER BY the row order is undefined. It may look stable on a small table and change when the data grows or a plan changes.

### Q16. Can you use HAVING without GROUP BY?
Yes. The whole table becomes one group: `SELECT COUNT(*) FROM employees HAVING COUNT(*) > 10` returns one row (15), or none if the condition is false.

## Frequently asked

### Q17. Write a query for the number of employees hired each year, only for years with more than one hire.
`GROUP BY` the year expression and add `HAVING COUNT(*) > 1` (see the example above: 2024 has 3 hires).

## Follow-ups

> [!FOLLOWUP]
> - How are NULLs sorted? First in ascending order in MySQL, SQLite and SQL Server; last in PostgreSQL and Oracle. Use `NULLS FIRST/LAST` where supported.
> - Does `AVG` count NULL as 0? No, it ignores NULLs. Use `AVG(COALESCE(x, 0))` to treat them as zero.
> - What's the difference between `UNION` and `DISTINCT`? Both remove duplicates. UNION combines two result sets first (covered in the next chapter).
