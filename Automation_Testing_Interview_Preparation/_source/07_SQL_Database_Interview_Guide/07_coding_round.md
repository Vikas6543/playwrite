# SQL Coding Round: 45 Classic Queries

All queries run on the sample HR database, and every result shown was produced by running the query. Where there's a well-known alternative or a dialect difference, it's noted briefly. Try writing each query before you read the solution.

## Salary and ranking questions

### C1. Find the highest salary.

<!-- run -->
```sql
SELECT MAX(salary) AS highest_salary FROM employees;
```

| highest_salary |
|---|
| 150000 |

### C2. Find the second highest salary.

<!-- run -->
```sql
SELECT MAX(salary) AS second_highest
FROM employees
WHERE salary < (SELECT MAX(salary) FROM employees);
```

| second_highest |
|---|
| 120000 |

Alternatives: `SELECT DISTINCT salary FROM employees ORDER BY salary DESC LIMIT 1 OFFSET 1` (returns no row instead of NULL when there's no second value), or DENSE_RANK (next question).

### C3. Find the Nth highest salary (N = 4), counting equal salaries once.

<!-- run -->
```sql
WITH ranked AS (
  SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk
  FROM employees
)
SELECT DISTINCT salary AS fourth_highest FROM ranked WHERE rnk = 4;
```

| fourth_highest |
|---|
| 95000 |

95000 is shared by Priya and Vikram. With RANK instead of DENSE_RANK, rank 5 wouldn't exist. Clarify with the interviewer whether ties count once.

### C4. Find the employees who earn the highest salary in each department.

<!-- run -->
```sql
SELECT e.dept_id, e.first_name, e.salary
FROM employees e
WHERE e.salary = (SELECT MAX(x.salary) FROM employees x WHERE x.dept_id = e.dept_id)
ORDER BY e.dept_id;
```

| dept_id | first_name | salary |
|---|---|---|
| 1 | Anita | 150000 |
| 2 | Neha | 98000 |
| 3 | Kavya | 65000 |
| 4 | Meera | 90000 |
| 5 | Suresh | 78000 |

### C5. Top 3 earners in the company, with ties.

<!-- run -->
```sql
SELECT first_name, salary
FROM (SELECT first_name, salary, RANK() OVER (ORDER BY salary DESC) AS rnk FROM employees) t
WHERE rnk <= 3
ORDER BY salary DESC, first_name;
```

| first_name | salary |
|---|---|
| Anita | 150000 |
| Rahul | 120000 |
| Neha | 98000 |

### C6. Employees earning more than their manager.

<!-- run -->
```sql
SELECT e.first_name AS employee, e.salary, m.first_name AS manager, m.salary AS manager_salary
FROM employees e
JOIN employees m ON m.id = e.manager_id
WHERE e.salary > m.salary;
```

| employee | salary | manager | manager_salary |
|---|---|---|---|
| Meera | 90000 | Rohan | 85000 |
| Neha | 98000 | Priya | 95000 |

### C7. Employees earning above their department's average.

<!-- run -->
```sql
WITH avg_by_dept AS (
  SELECT dept_id, AVG(salary) AS avg_sal FROM employees GROUP BY dept_id
)
SELECT e.first_name, e.dept_id, e.salary, ROUND(a.avg_sal, 2) AS dept_avg
FROM employees e
JOIN avg_by_dept a ON a.dept_id = e.dept_id
WHERE e.salary > a.avg_sal
ORDER BY e.dept_id, e.salary DESC;
```

| first_name | dept_id | salary | dept_avg |
|---|---|---|---|
| Anita | 1 | 150000 | 109250.00 |
| Rahul | 1 | 120000 | 109250.00 |
| Neha | 2 | 98000 | 83750.00 |
| Priya | 2 | 95000 | 83750.00 |
| Kavya | 3 | 65000 | 57500.00 |
| Meera | 4 | 90000 | 78333.33 |
| Rohan | 4 | 85000 | 78333.33 |

### C8. Department with the highest total salary.

<!-- run -->
```sql
SELECT d.dept_name, SUM(e.salary) AS total
FROM employees e
JOIN departments d ON d.dept_id = e.dept_id
GROUP BY d.dept_name
ORDER BY total DESC
LIMIT 1;
```

| dept_name | total |
|---|---|
| Engineering | 437000 |

With a possible tie for first place, use `RANK()` or `HAVING SUM(salary) = (SELECT MAX(...) ...)` instead of `LIMIT 1`.

### C9. Lowest-paid employee in each city (ignore NULL city).

<!-- run -->
```sql
SELECT city, first_name, salary
FROM (SELECT city, first_name, salary,
             ROW_NUMBER() OVER (PARTITION BY city ORDER BY salary, id) AS rn
      FROM employees
      WHERE city IS NOT NULL) t
WHERE rn = 1
ORDER BY city;
```

| city | first_name | salary |
|---|---|---|
| Bengaluru | Karan | 72000 |
| Delhi | Amit | 60000 |
| Mumbai | Kavya | 65000 |
| Pune | Divya | 55000 |

### C10. The salary difference between each employee and the next lower-paid colleague in their department.

<!-- run -->
```sql
SELECT dept_id, first_name, salary,
       salary - LEAD(salary) OVER (PARTITION BY dept_id ORDER BY salary DESC) AS gap_to_next
FROM employees
WHERE dept_id = 2
ORDER BY salary DESC;
```

| dept_id | first_name | salary | gap_to_next |
|---|---|---|---|
| 2 | Neha | 98000 | 3000 |
| 2 | Priya | 95000 | 23000 |
| 2 | Arjun | 72000 | 2000 |
| 2 | Sneha | 70000 | NULL |

## Counting and grouping questions

### C11. Number of employees in each department, including empty departments.

<!-- run -->
```sql
SELECT d.dept_name, COUNT(e.id) AS headcount
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.dept_id
GROUP BY d.dept_name
ORDER BY headcount DESC, d.dept_name;
```

| dept_name | headcount |
|---|---|
| Engineering | 4 |
| QA | 4 |
| Sales | 3 |
| HR | 2 |
| Finance | 1 |
| Marketing | 0 |

### C12. Departments with more than 3 employees.

<!-- run -->
```sql
SELECT dept_id, COUNT(*) AS headcount
FROM employees
GROUP BY dept_id
HAVING COUNT(*) > 3;
```

| dept_id | headcount |
|---|---|
| 1 | 4 |
| 2 | 4 |

### C13. Departments with no employees.

<!-- run -->
```sql
SELECT d.dept_name
FROM departments d
WHERE NOT EXISTS (SELECT 1 FROM employees e WHERE e.dept_id = d.dept_id);
```

| dept_name |
|---|
| Marketing |

### C14. Number of employees hired per year.

<!-- run -->
```sql
SELECT substr(hire_date, 1, 4) AS year, COUNT(*) AS hires
FROM employees
GROUP BY year
ORDER BY year;
```

| year | hires |
|---|---|
| 2015 | 1 |
| 2016 | 1 |
| 2017 | 1 |
| 2018 | 2 |
| 2019 | 2 |
| 2020 | 1 |
| 2021 | 2 |
| 2022 | 1 |
| 2023 | 1 |
| 2024 | 3 |

### C15. Number of direct reports for each manager.

<!-- run -->
```sql
SELECT m.first_name AS manager, COUNT(e.id) AS direct_reports
FROM employees m
JOIN employees e ON e.manager_id = m.id
GROUP BY m.id, m.first_name
ORDER BY direct_reports DESC, manager;
```

| manager | direct_reports |
|---|---|
| Anita | 5 |
| Priya | 3 |
| Kavya | 2 |
| Rahul | 2 |
| Rohan | 2 |

### C16. Each department's share of the total payroll, as a percentage.

<!-- run -->
```sql
SELECT COALESCE(d.dept_name, 'Unassigned') AS dept,
       ROUND(100.0 * SUM(e.salary) / (SELECT SUM(salary) FROM employees), 2) AS pct_of_payroll
FROM employees e
LEFT JOIN departments d ON d.dept_id = e.dept_id
GROUP BY dept
ORDER BY pct_of_payroll DESC;
```

| dept | pct_of_payroll |
|---|---|
| Engineering | 34.82 |
| QA | 26.69 |
| Sales | 18.73 |
| HR | 9.16 |
| Finance | 6.22 |
| Unassigned | 4.38 |

`100.0` forces decimal division. With `100 *` and integer columns, some databases (SQL Server, PostgreSQL with integers) do integer division and round down to whole numbers.

### C17. Count employees in each salary band.

<!-- run -->
```sql
SELECT CASE WHEN salary < 60000 THEN '1: < 60k'
            WHEN salary < 90000 THEN '2: 60k-89k'
            ELSE '3: >= 90k' END AS band,
       COUNT(*) AS employees
FROM employees
GROUP BY band
ORDER BY band;
```

| band | employees |
|---|---|
| 1: < 60k | 2 |
| 2: 60k-89k | 7 |
| 3: >= 90k | 6 |

## Duplicates and data-quality questions

### C18. Find duplicate values in a column.

<!-- run -->
```sql
SELECT salary, COUNT(*) AS cnt
FROM employees
GROUP BY salary
HAVING COUNT(*) > 1
ORDER BY salary DESC;
```

| salary | cnt |
|---|---|
| 95000 | 2 |
| 72000 | 2 |

### C19. Show the full rows that share a salary with someone else.

<!-- run -->
```sql
SELECT id, first_name, salary
FROM employees
WHERE salary IN (SELECT salary FROM employees GROUP BY salary HAVING COUNT(*) > 1)
ORDER BY salary DESC, id;
```

| id | first_name | salary |
|---|---|---|
| 3 | Priya | 95000 |
| 4 | Vikram | 95000 |
| 6 | Arjun | 72000 |
| 14 | Karan | 72000 |

### C20. Delete duplicate rows, keeping the lowest id.

<!-- run -->
```sql
CREATE TABLE emails (id INT, email VARCHAR(100));
INSERT INTO emails VALUES (1,'a@x.com'),(2,'b@x.com'),(3,'a@x.com'),(4,'c@x.com'),(5,'b@x.com');

DELETE FROM emails
WHERE id NOT IN (SELECT MIN(id) FROM emails GROUP BY email);

SELECT * FROM emails ORDER BY id;
```

| id | email |
|---|---|
| 1 | a@x.com |
| 2 | b@x.com |
| 4 | c@x.com |

Alternative: `ROW_NUMBER() OVER (PARTITION BY email ORDER BY id)` in a CTE and delete where `rn > 1` (SQL Server can `DELETE` from the CTE directly). In MySQL, deleting from a table you're also selecting from needs a derived table or a self-join.

### C21. Employees without a manager (the top of the hierarchy).

<!-- run -->
```sql
SELECT id, first_name FROM employees WHERE manager_id IS NULL;
```

| id | first_name |
|---|---|
| 1 | Anita |

### C22. Employees with a NULL or missing value in any optional column.

<!-- run -->
```sql
SELECT id, first_name, dept_id, city
FROM employees
WHERE dept_id IS NULL OR city IS NULL;
```

| id | first_name | dept_id | city |
|---|---|---|---|
| 13 | Divya | NULL | Pune |
| 15 | Pooja | 3 | NULL |

### C23. Employees whose salary decreased at some point.

<!-- run -->
```sql
SELECT DISTINCT h.emp_id, e.first_name
FROM (SELECT emp_id, salary,
             LAG(salary) OVER (PARTITION BY emp_id ORDER BY effective_date) AS prev
      FROM salaries_history) h
JOIN employees e ON e.id = h.emp_id
WHERE h.salary < h.prev;
```

| emp_id | first_name |
|---|---|
| 10 | Amit |

### C24. Employees whose current salary doesn't match their latest history entry.

<!-- run -->
```sql
SELECT e.id, e.first_name, e.salary AS current_salary, h.salary AS latest_history
FROM employees e
JOIN salaries_history h ON h.emp_id = e.id
WHERE h.effective_date = (SELECT MAX(effective_date) FROM salaries_history WHERE emp_id = e.id)
  AND h.salary <> e.salary;
```

| id | first_name | current_salary | latest_history |
|---|---|---|---|
| (no rows) |  |  |  |

An empty result means current salaries and history agree — a reconciliation query you'd run after a payroll release.

## Join and relationship questions

### C25. Employee name with department name and location.

<!-- run -->
```sql
SELECT e.first_name, COALESCE(d.dept_name, '-') AS dept, COALESCE(d.location, '-') AS location
FROM employees e
LEFT JOIN departments d ON d.dept_id = e.dept_id
WHERE e.id <= 4 OR e.id = 13
ORDER BY e.id;
```

| first_name | dept | location |
|---|---|---|
| Anita | Engineering | Bengaluru |
| Rahul | Engineering | Bengaluru |
| Priya | QA | Pune |
| Vikram | Engineering | Bengaluru |
| Divya | - | - |

### C26. Employees not assigned to any project.

<!-- run -->
```sql
SELECT e.first_name
FROM employees e
LEFT JOIN employee_projects ep ON ep.emp_id = e.id
WHERE ep.emp_id IS NULL
ORDER BY e.first_name;
```

| first_name |
|---|
| Anita |
| Divya |
| Suresh |

### C27. Projects with no one assigned.

<!-- run -->
```sql
SELECT p.project_name
FROM projects p
WHERE NOT EXISTS (SELECT 1 FROM employee_projects ep WHERE ep.project_id = p.project_id);
```

| project_name |
|---|
| Data Warehouse |

### C28. Employees working on more than one project.

<!-- run -->
```sql
SELECT e.first_name, COUNT(*) AS projects, SUM(ep.hours_per_week) AS total_hours
FROM employee_projects ep
JOIN employees e ON e.id = ep.emp_id
GROUP BY e.id, e.first_name
HAVING COUNT(*) > 1;
```

| first_name | projects | total_hours |
|---|---|---|
| Vikram | 2 | 40 |
| Neha | 2 | 40 |

### C29. Employees assigned more than 40 hours per week in total (overallocated).

<!-- run -->
```sql
SELECT e.first_name, SUM(ep.hours_per_week) AS hours
FROM employee_projects ep
JOIN employees e ON e.id = ep.emp_id
GROUP BY e.id, e.first_name
HAVING SUM(ep.hours_per_week) > 40;
```

| first_name | hours |
|---|---|
| (no rows) |  |

No rows — Neha (35 + 5) and Vikram (30 + 10) are at exactly 40. Boundary values matter: `> 40` and `>= 40` give different answers, which is the kind of thing to confirm with the requirement.

### C30. Each project's team size and total weekly hours, with the lead's name.

<!-- run -->
```sql
SELECT p.project_name,
       COUNT(ep.emp_id) AS team_size,
       COALESCE(SUM(ep.hours_per_week), 0) AS weekly_hours,
       MAX(CASE WHEN ep.role = 'Lead' THEN e.first_name END) AS lead
FROM projects p
LEFT JOIN employee_projects ep ON ep.project_id = p.project_id
LEFT JOIN employees e ON e.id = ep.emp_id
GROUP BY p.project_id, p.project_name
ORDER BY p.project_id;
```

| project_name | team_size | weekly_hours | lead |
|---|---|---|---|
| Payroll Revamp | 3 | 90 | Rahul |
| Test Automation Framework | 5 | 140 | Priya |
| Recruitment Portal | 2 | 50 | Kavya |
| CRM Integration | 4 | 95 | Rohan |
| Data Warehouse | 0 | 0 | NULL |

### C31. Pairs of employees who live in the same city (each pair once).

<!-- run -->
```sql
SELECT a.first_name AS emp1, b.first_name AS emp2, a.city
FROM employees a
JOIN employees b ON a.city = b.city AND a.id < b.id
WHERE a.city = 'Delhi'
ORDER BY a.id, b.id;
```

| emp1 | emp2 | city |
|---|---|---|
| Rohan | Meera | Delhi |
| Rohan | Amit | Delhi |
| Meera | Amit | Delhi |

`a.id < b.id` removes self-pairs and mirrored duplicates (Rohan–Meera and Meera–Rohan).

### C32. The full management chain above Sneha.

<!-- run -->
```sql
WITH RECURSIVE up(id, first_name, manager_id, depth) AS (
  SELECT id, first_name, manager_id, 0 FROM employees WHERE first_name = 'Sneha'
  UNION ALL
  SELECT m.id, m.first_name, m.manager_id, u.depth + 1
  FROM employees m JOIN up u ON m.id = u.manager_id
)
SELECT depth, first_name FROM up ORDER BY depth;
```

| depth | first_name |
|---|---|
| 0 | Sneha |
| 1 | Priya |
| 2 | Anita |

### C33. Everyone who reports (directly or indirectly) to Rahul.

<!-- run -->
```sql
WITH RECURSIVE team(id, first_name) AS (
  SELECT id, first_name FROM employees WHERE manager_id = (SELECT id FROM employees WHERE first_name = 'Rahul')
  UNION ALL
  SELECT e.id, e.first_name FROM employees e JOIN team t ON e.manager_id = t.id
)
SELECT first_name FROM team ORDER BY first_name;
```

| first_name |
|---|
| Karan |
| Vikram |

## Date and string questions

### C34. Employees hired in the last 90 days (as of 2025-01-15).

<!-- run -->
```sql
SELECT first_name, hire_date
FROM employees
WHERE hire_date >= date('2025-01-15', '-90 days')
ORDER BY hire_date;
```

| first_name | hire_date |
|---|---|
| Karan | 2024-11-20 |
| Pooja | 2024-12-28 |

Dialects: `CURRENT_DATE - INTERVAL '90 days'` (PostgreSQL), `DATE_SUB(CURDATE(), INTERVAL 90 DAY)` (MySQL), `DATEADD(day, -90, GETDATE())` (SQL Server).

### C35. Each employee's tenure in whole years (as of 2025-01-15).

<!-- run -->
```sql
SELECT first_name, hire_date,
       CAST((julianday('2025-01-15') - julianday(hire_date)) / 365.25 AS INT) AS years
FROM employees
WHERE id IN (1, 2, 9, 15)
ORDER BY hire_date;
```

| first_name | hire_date | years |
|---|---|---|
| Anita | 2015-04-01 | 9 |
| Rahul | 2017-06-15 | 7 |
| Meera | 2022-05-10 | 2 |
| Pooja | 2024-12-28 | 0 |

### C36. Employees hired in the same month as another employee (any year).

<!-- run -->
```sql
SELECT substr(hire_date, 6, 2) AS month, GROUP_CONCAT(first_name, ', ') AS employees
FROM employees
GROUP BY month
HAVING COUNT(*) > 1
ORDER BY month;
```

| month | employees |
|---|---|
| 01 | Priya, Amit |
| 11 | Kavya, Karan |
| 12 | Suresh, Pooja |

`GROUP_CONCAT` (MySQL, SQLite) = `STRING_AGG(name, ', ')` (PostgreSQL, SQL Server) = `LISTAGG` (Oracle).

### C37. Extract the email domain and count employees per domain.

<!-- run -->
```sql
SELECT substr(email, instr(email, '@') + 1) AS domain, COUNT(*) AS cnt
FROM employees
GROUP BY domain;
```

| domain | cnt |
|---|---|
| hrcorp.com | 15 |

### C38. Names that start and end with a vowel.

<!-- run -->
```sql
SELECT first_name
FROM employees
WHERE lower(substr(first_name, 1, 1)) IN ('a','e','i','o','u')
  AND lower(substr(first_name, -1, 1)) IN ('a','e','i','o','u')
ORDER BY first_name;
```

| first_name |
|---|
| Anita |

### C39. Format names as "LASTNAME, Firstname" and their length.

<!-- run -->
```sql
SELECT upper(last_name) || ', ' || first_name AS formatted,
       length(first_name) + length(last_name) AS letters
FROM employees
WHERE dept_id = 3
ORDER BY last_name;
```

| formatted | letters |
|---|---|
| BHATT, Pooja | 10 |
| REDDY, Kavya | 10 |

## Window function and reporting questions

### C40. Running total of hires per year.

<!-- run -->
```sql
SELECT year, hires, SUM(hires) OVER (ORDER BY year) AS cumulative
FROM (SELECT substr(hire_date, 1, 4) AS year, COUNT(*) AS hires FROM employees GROUP BY year) t
ORDER BY year;
```

| year | hires | cumulative |
|---|---|---|
| 2015 | 1 | 1 |
| 2016 | 1 | 2 |
| 2017 | 1 | 3 |
| 2018 | 2 | 5 |
| 2019 | 2 | 7 |
| 2020 | 1 | 8 |
| 2021 | 2 | 10 |
| 2022 | 1 | 11 |
| 2023 | 1 | 12 |
| 2024 | 3 | 15 |

### C41. Each employee's salary as a rank within their department, and the department size.

<!-- run -->
```sql
SELECT dept_id, first_name, salary,
       RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rank_in_dept,
       COUNT(*) OVER (PARTITION BY dept_id) AS dept_size
FROM employees
WHERE dept_id IN (1, 4)
ORDER BY dept_id, rank_in_dept;
```

| dept_id | first_name | salary | rank_in_dept | dept_size |
|---|---|---|---|---|
| 1 | Anita | 150000 | 1 | 4 |
| 1 | Rahul | 120000 | 2 | 4 |
| 1 | Vikram | 95000 | 3 | 4 |
| 1 | Karan | 72000 | 4 | 4 |
| 4 | Meera | 90000 | 1 | 3 |
| 4 | Rohan | 85000 | 2 | 3 |
| 4 | Amit | 60000 | 3 | 3 |

### C42. The first and the most recent hire in each department.

<!-- run -->
```sql
SELECT DISTINCT dept_id,
       FIRST_VALUE(first_name) OVER w AS first_hire,
       LAST_VALUE(first_name)  OVER w AS latest_hire
FROM employees
WHERE dept_id IS NOT NULL
WINDOW w AS (PARTITION BY dept_id ORDER BY hire_date
             ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)
ORDER BY dept_id;
```

| dept_id | first_hire | latest_hire |
|---|---|---|
| 1 | Anita | Karan |
| 2 | Priya | Neha |
| 3 | Kavya | Pooja |
| 4 | Rohan | Amit |
| 5 | Suresh | Suresh |

Without the explicit frame, `LAST_VALUE` would return the current row, because the default frame ends at the current row.

### C43. Split employees into salary quartiles.

<!-- run -->
```sql
SELECT first_name, salary, NTILE(4) OVER (ORDER BY salary DESC) AS quartile
FROM employees
WHERE dept_id IN (1, 2)
ORDER BY salary DESC, first_name;
```

| first_name | salary | quartile |
|---|---|---|
| Anita | 150000 | 1 |
| Rahul | 120000 | 1 |
| Neha | 98000 | 2 |
| Priya | 95000 | 2 |
| Vikram | 95000 | 3 |
| Arjun | 72000 | 3 |
| Karan | 72000 | 4 |
| Sneha | 70000 | 4 |

### C44. Show the gap in days between consecutive hires.

<!-- run -->
```sql
SELECT first_name, hire_date,
       CAST(julianday(hire_date) - julianday(LAG(hire_date) OVER (ORDER BY hire_date)) AS INT) AS days_since_previous_hire
FROM employees
WHERE hire_date >= '2022-01-01'
ORDER BY hire_date;
```

| first_name | hire_date | days_since_previous_hire |
|---|---|---|
| Meera | 2022-05-10 | NULL |
| Amit | 2023-01-09 | 244 |
| Divya | 2024-10-01 | 631 |
| Karan | 2024-11-20 | 50 |
| Pooja | 2024-12-28 | 38 |

### C45. Pivot: headcount per department per city.

<!-- run -->
```sql
SELECT COALESCE(d.dept_name, 'Unassigned') AS dept,
       SUM(CASE WHEN e.city = 'Bengaluru' THEN 1 ELSE 0 END) AS bengaluru,
       SUM(CASE WHEN e.city = 'Pune'      THEN 1 ELSE 0 END) AS pune,
       SUM(CASE WHEN e.city = 'Mumbai'    THEN 1 ELSE 0 END) AS mumbai,
       SUM(CASE WHEN e.city = 'Delhi'     THEN 1 ELSE 0 END) AS delhi,
       SUM(CASE WHEN e.city IS NULL       THEN 1 ELSE 0 END) AS unknown
FROM employees e
LEFT JOIN departments d ON d.dept_id = e.dept_id
GROUP BY dept
ORDER BY dept;
```

| dept | bengaluru | pune | mumbai | delhi | unknown |
|---|---|---|---|---|---|
| Engineering | 4 | 0 | 0 | 0 | 0 |
| Finance | 0 | 0 | 1 | 0 | 0 |
| HR | 0 | 0 | 1 | 0 | 1 |
| QA | 0 | 4 | 0 | 0 | 0 |
| Sales | 0 | 0 | 0 | 3 | 0 |
| Unassigned | 0 | 1 | 0 | 0 | 0 |

## How to approach a live SQL question

1. **Clarify**: ties? NULLs? "Department with no employees" included? Which database?
2. **Say the grain** of the result: one row per what?
3. **Build up step by step**: start with FROM/JOIN, check the row count, then add WHERE, GROUP BY and so on.
4. **Check edge cases aloud**: NULLs, ties, empty groups, duplicates from joins.
5. **Offer an alternative**: subquery vs window function, and mention performance (indexes) if asked.

> [!INTERVIEW] Interviewers value the clarifying questions as much as the query. "Should employees with equal salaries count as one rank?" shows you think like a tester.
