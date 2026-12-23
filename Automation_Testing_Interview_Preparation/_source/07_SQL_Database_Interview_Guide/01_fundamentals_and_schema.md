# How to Use This Guide

This guide prepares you for the SQL and database round of an Automation QA / SDET interview. It goes from the basics to advanced topics: what a database is, how to write SQL, how to validate data, and how to check the database from a Playwright + TypeScript framework.

Interviewers rarely ask SQL for its own sake. They want to know three things:

1. **Can you read and write SQL with confidence?** Joins, grouping, subqueries and window functions come up again and again.
2. **Do you understand the database well enough to test it?** Constraints, transactions, indexes and normalization explain *why* a bug happens.
3. **Can you use the database in your automation?** For example, to create test data, check that a UI or API action saved the right row, and clean up after the test.

## How the guide is organised

| Part | What you will learn | Why it matters for a tester |
|---|---|---|
| Fundamentals | DBMS, RDBMS, SQL vs NoSQL, ACID | Talk about databases with the right words |
| SQL command families | DDL, DML, DQL, DCL, TCL | Know what each command does and what it can break |
| Querying | SELECT, WHERE, ORDER BY, pagination | Find the exact rows you need to check |
| Grouping | Aggregates, GROUP BY, HAVING | Check counts and totals shown on reports and dashboards |
| Joins & sets | All join types, UNION, INTERSECT, EXCEPT | Check data that is spread across tables |
| Subqueries & CTEs | Correlated subqueries, EXISTS, recursive CTE | Write readable validation queries |
| Window functions | ROW_NUMBER, RANK, LAG/LEAD, running totals | Solve "top N per group" and "compare with previous row" |
| Database objects | Views, procedures, triggers, keys, constraints, indexes | Test the database layer itself |
| Transactions & design | Isolation levels, locks, normalization | Explain concurrency bugs and how tables are designed |
| Database testing | What to verify, migration testing | Plan a database test strategy |
| Automation | Node/TypeScript DB helper, fixtures, Playwright test | Validate the UI and API against the database |
| Coding round | 45 classic interview queries | Pass the live SQL test |

## Conventions used in this guide

- Every query runs against **one sample HR database** (employees, departments, projects...). It is defined in this chapter. Create it once and run every query yourself.
- When a query has a **Result** table under it, that result was produced by running the query (on SQLite 3.50). Your output should look the same apart from formatting. For example, MySQL may print `72500.0000` where this guide shows `72500.00`.
- Some queries are **dialect-specific** (MySQL, PostgreSQL, SQL Server or Oracle syntax). They are marked with a `-- MySQL`, `-- PostgreSQL`, `-- SQL Server` or `-- Oracle` comment at the top and have no result table, because they were not run on SQLite.

> [!TIP]
> Install **DB Browser for SQLite** or use any online SQL playground. Paste the schema script from this chapter and you have the same database. Practising queries is far better than reading them.

# Database Fundamentals

## What is a database?

A **database** is an organised collection of data that is stored so it can be easily read, searched, updated and protected. Every real web application you test has one:

- **E-commerce**: users, carts, orders, payments
- **Banking**: accounts, transactions, beneficiaries
- **HR portal**: employees, departments, payroll, leave requests

When you click **Save** on an HR portal's "Add Employee" form, the browser calls an API. The API runs SQL such as `INSERT INTO employees ...`, and the data is stored for good. **The UI is just a window onto the database.** The UI may say "Employee saved", yet the database may hold the wrong salary, a missing department or a duplicate row. That is why testers check the database.

```mermaid
flowchart LR
  U["User on HR portal"] --> UI["Web UI"]
  UI -->|HTTP request| API["Backend API"]
  API -->|SQL| DB[("Database")]
  T["Automation test"] -.->|1. drive UI or API| UI
  T -.->|2. verify row| DB
```

## DBMS vs RDBMS

A **DBMS** (Database Management System) is the software that stores data and lets you work with it. An **RDBMS** (Relational DBMS) is a DBMS that stores data in **tables** (relations) that are linked by **keys** and queried with **SQL**.

| Aspect | DBMS | RDBMS |
|---|---|---|
| Data storage | Files, hierarchies, key-value, documents | Tables of rows and columns |
| Relationships | Not enforced | Enforced with primary and foreign keys |
| Normalization | Usually not supported | Supported (1NF, 2NF, 3NF...) |
| Integrity constraints | Few or none | NOT NULL, UNIQUE, CHECK, FK... |
| ACID transactions | Not always | Yes |
| Multi-user access | Limited | Designed for many concurrent users |
| Query language | Varies | SQL |
| Examples | File systems, early XML stores, some NoSQL stores | MySQL, PostgreSQL, SQL Server, Oracle, SQLite |

> [!INTERVIEW]
> "Every RDBMS is a DBMS, but not every DBMS is relational. An RDBMS stores data in related tables, enforces integrity with keys and constraints, supports ACID transactions and is queried with SQL. In my projects we used PostgreSQL (or MySQL), and I used SQL to validate the data behind the UI and APIs."

## Tables, rows, columns and keys

| Term | Also called | Meaning | HR example |
|---|---|---|---|
| Table | Relation | A set of rows about one kind of thing | `employees` |
| Row | Record, tuple | One item | Employee Rahul Verma |
| Column | Field, attribute | One property, with a data type | `salary INT` |
| Primary key | PK | Column(s) that uniquely identify each row | `employees.id` |
| Foreign key | FK | Column that points to a PK in another table | `employees.dept_id` -> `departments.dept_id` |
| Schema | | The structure: tables, columns, types and constraints, or a named group of tables | `hr` schema |
| Cell | Value | The value where one row meets one column | `120000` |

## SQL vs NoSQL

**SQL databases** are relational and have a fixed schema. **NoSQL databases** are non-relational and have a flexible schema. They store documents, key-value pairs, wide columns or graphs.

| Aspect | SQL (relational) | NoSQL |
|---|---|---|
| Data model | Tables with rows and columns | Document, key-value, column-family, graph |
| Schema | Fixed, defined up front | Flexible, can change per record |
| Query language | SQL (standard) | Database-specific API (e.g. MongoDB queries) |
| Relationships | Joins and foreign keys | Embedded documents or references; joins are limited |
| Transactions | Strong ACID | Often BASE / eventual consistency (many now offer ACID too) |
| Scaling | Mostly vertical (bigger server), plus read replicas | Built to scale horizontally (sharding) |
| Best for | Banking, HR, orders: structured data where integrity matters | Catalogs, logs, sessions, real-time feeds, big data |
| Examples | MySQL, PostgreSQL, SQL Server, Oracle | MongoDB, Redis, Cassandra, DynamoDB, Neo4j |

> [!NOTE]
> Many real projects use both. For example, PostgreSQL for orders and payments, Redis for sessions and cache, Elasticsearch for search. As a tester you may need to check data in more than one store.

## ACID properties

ACID describes how a reliable database handles a **transaction**: a group of SQL statements that must succeed or fail as one unit.

Banking example: transfer 5,000 from account A to account B. That is two updates: subtract from A, then add to B.

| Property | Meaning | Banking example | What a tester can check |
|---|---|---|---|
| **Atomicity** | All or nothing | If adding to B fails, the deduction from A is rolled back | Make step 2 fail on purpose and confirm A's balance is unchanged |
| **Consistency** | Data moves from one valid state to another; all rules (constraints) hold | A balance can never go below 0 if a CHECK constraint forbids it | Try an invalid transfer and expect it to be rejected |
| **Isolation** | Transactions running at the same time do not see each other's half-finished work | Two transfers from A at the same time do not both use the same old balance | Run concurrent API calls and check the final balance |
| **Durability** | Once committed, data survives crashes and restarts | After "Transfer successful", a server restart does not lose it | Usually checked by DBAs/infra; testers confirm data persists after a restart in a test environment |

```mermaid
sequenceDiagram
  participant App
  participant DB
  App->>DB: BEGIN
  App->>DB: UPDATE accounts SET balance = balance - 5000 WHERE id = 'A'
  App->>DB: UPDATE accounts SET balance = balance + 5000 WHERE id = 'B'
  alt both succeed
    App->>DB: COMMIT
  else any failure
    App->>DB: ROLLBACK
  end
```

## Popular relational databases

| Database | Typical use | Notable syntax |
|---|---|---|
| MySQL / MariaDB | Web apps, start-ups, LAMP stack | `LIMIT`, backtick identifiers, `AUTO_INCREMENT` |
| PostgreSQL | Modern apps, analytics, rich types (JSONB, arrays) | `LIMIT/OFFSET`, `SERIAL`/`IDENTITY`, `ILIKE`, `RETURNING` |
| Microsoft SQL Server | Enterprise .NET applications | `TOP`, `IDENTITY`, `[brackets]`, T-SQL |
| Oracle | Large enterprises, banking | `FETCH FIRST`, `ROWNUM`, sequences, PL/SQL, `DUAL` |
| SQLite | Embedded databases, mobile apps, local testing | File-based, dynamic typing |

# The Sample HR Database

All examples in this guide use the database of a fictional company, **HRCorp**. It has five tables:

| Table | Holds | Key columns |
|---|---|---|
| `departments` | Departments of the company | `dept_id` (PK) |
| `employees` | Employees, with salary, department, manager and city | `id` (PK), `dept_id` (FK), `manager_id` (FK to `employees.id`) |
| `projects` | Projects, each owned by a department | `project_id` (PK), `dept_id` (FK) |
| `employee_projects` | Which employee works on which project (many-to-many) | (`emp_id`, `project_id`) composite PK |
| `salaries_history` | Each salary change of an employee | `history_id` (PK), `emp_id` (FK) |

## ER diagram

```mermaid
erDiagram
  DEPARTMENTS ||--o{ EMPLOYEES : "has"
  EMPLOYEES ||--o{ EMPLOYEES : "manages"
  DEPARTMENTS ||--o{ PROJECTS : "owns"
  EMPLOYEES ||--o{ EMPLOYEE_PROJECTS : "assigned"
  PROJECTS ||--o{ EMPLOYEE_PROJECTS : "staffed by"
  EMPLOYEES ||--o{ SALARIES_HISTORY : "salary changes"
  DEPARTMENTS {
    int dept_id PK
    varchar dept_name
    varchar location
  }
  EMPLOYEES {
    int id PK
    varchar first_name
    varchar last_name
    varchar email
    int salary
    int dept_id FK
    int manager_id FK
    date hire_date
    varchar city
  }
  PROJECTS {
    int project_id PK
    varchar project_name
    int dept_id FK
    date start_date
    date end_date
    int budget
  }
  EMPLOYEE_PROJECTS {
    int emp_id PK
    int project_id PK
    varchar role
    int hours_per_week
  }
  SALARIES_HISTORY {
    int history_id PK
    int emp_id FK
    int salary
    date effective_date
  }
```

How to read the relationships:

- **One department has many employees** (`||--o{`). An employee belongs to zero or one department. `dept_id` can be NULL for a new joiner who has not been assigned yet.
- **Self-relationship**: `employees.manager_id` points to another row in `employees`. This is what makes the **self join** and **recursive CTE** examples possible.
- **Many-to-many**: an employee can work on many projects and a project has many employees. The **junction table** `employee_projects` resolves this.

## Schema and seed script

The script below is standard SQL. It runs as-is on SQLite, PostgreSQL and MySQL 8. For SQL Server, change `DATE` literals only if your collation needs it. For Oracle, use `VARCHAR2` and `NUMBER`.

<!-- schema -->
```sql
CREATE TABLE departments (
  dept_id    INT PRIMARY KEY,
  dept_name  VARCHAR(50) NOT NULL UNIQUE,
  location   VARCHAR(50) NOT NULL
);

CREATE TABLE employees (
  id          INT PRIMARY KEY,
  first_name  VARCHAR(50)  NOT NULL,
  last_name   VARCHAR(50)  NOT NULL,
  email       VARCHAR(100) NOT NULL UNIQUE,
  salary      INT          NOT NULL CHECK (salary > 0),
  dept_id     INT          REFERENCES departments(dept_id),
  manager_id  INT          REFERENCES employees(id),
  hire_date   DATE         NOT NULL,
  city        VARCHAR(50)
);

CREATE TABLE projects (
  project_id    INT PRIMARY KEY,
  project_name  VARCHAR(100) NOT NULL,
  dept_id       INT NOT NULL REFERENCES departments(dept_id),
  start_date    DATE NOT NULL,
  end_date      DATE,
  budget        INT
);

CREATE TABLE employee_projects (
  emp_id          INT NOT NULL REFERENCES employees(id),
  project_id      INT NOT NULL REFERENCES projects(project_id),
  role            VARCHAR(30) NOT NULL,
  hours_per_week  INT NOT NULL DEFAULT 40,
  PRIMARY KEY (emp_id, project_id)
);

CREATE TABLE salaries_history (
  history_id      INT PRIMARY KEY,
  emp_id          INT NOT NULL REFERENCES employees(id),
  salary          INT NOT NULL,
  effective_date  DATE NOT NULL
);

INSERT INTO departments (dept_id, dept_name, location) VALUES
  (1, 'Engineering', 'Bengaluru'),
  (2, 'QA',          'Pune'),
  (3, 'HR',          'Mumbai'),
  (4, 'Sales',       'Delhi'),
  (5, 'Finance',     'Mumbai'),
  (6, 'Marketing',   'Hyderabad');

INSERT INTO employees (id, first_name, last_name, email, salary, dept_id, manager_id, hire_date, city) VALUES
  (1,  'Anita',  'Sharma',   'anita.sharma@hrcorp.com',   150000, 1,    NULL, '2015-04-01', 'Bengaluru'),
  (2,  'Rahul',  'Verma',    'rahul.verma@hrcorp.com',    120000, 1,    1,    '2017-06-15', 'Bengaluru'),
  (3,  'Priya',  'Nair',     'priya.nair@hrcorp.com',      95000, 2,    1,    '2018-01-10', 'Pune'),
  (4,  'Vikram', 'Singh',    'vikram.singh@hrcorp.com',    95000, 1,    2,    '2019-03-20', 'Bengaluru'),
  (5,  'Sneha',  'Patil',    'sneha.patil@hrcorp.com',     70000, 2,    3,    '2020-07-01', 'Pune'),
  (6,  'Arjun',  'Mehta',    'arjun.mehta@hrcorp.com',     72000, 2,    3,    '2021-02-15', 'Pune'),
  (7,  'Kavya',  'Reddy',    'kavya.reddy@hrcorp.com',     65000, 3,    1,    '2019-11-05', 'Mumbai'),
  (8,  'Rohan',  'Das',      'rohan.das@hrcorp.com',       85000, 4,    1,    '2018-08-25', 'Delhi'),
  (9,  'Meera',  'Iyer',     'meera.iyer@hrcorp.com',      90000, 4,    8,    '2022-05-10', 'Delhi'),
  (10, 'Amit',   'Kumar',    'amit.kumar@hrcorp.com',      60000, 4,    8,    '2023-01-09', 'Delhi'),
  (11, 'Neha',   'Gupta',    'neha.gupta@hrcorp.com',      98000, 2,    3,    '2021-09-30', 'Pune'),
  (12, 'Suresh', 'Rao',      'suresh.rao@hrcorp.com',      78000, 5,    1,    '2016-12-01', 'Mumbai'),
  (13, 'Divya',  'Joshi',    'divya.joshi@hrcorp.com',     55000, NULL, 7,    '2024-10-01', 'Pune'),
  (14, 'Karan',  'Malhotra', 'karan.malhotra@hrcorp.com',  72000, 1,    2,    '2024-11-20', 'Bengaluru'),
  (15, 'Pooja',  'Bhatt',    'pooja.bhatt@hrcorp.com',     50000, 3,    7,    '2024-12-28', NULL);

INSERT INTO projects (project_id, project_name, dept_id, start_date, end_date, budget) VALUES
  (101, 'Payroll Revamp',            1, '2024-01-15', NULL,         500000),
  (102, 'Test Automation Framework', 2, '2024-03-01', NULL,         200000),
  (103, 'Recruitment Portal',        3, '2023-06-01', '2024-02-28', 150000),
  (104, 'CRM Integration',           4, '2024-05-01', NULL,         300000),
  (105, 'Data Warehouse',            1, '2025-02-01', NULL,         800000);

INSERT INTO employee_projects (emp_id, project_id, role, hours_per_week) VALUES
  (2,  101, 'Lead',       20),
  (4,  101, 'Developer',  30),
  (14, 101, 'Developer',  40),
  (3,  102, 'Lead',       15),
  (5,  102, 'SDET',       40),
  (6,  102, 'SDET',       40),
  (11, 102, 'SDET',       35),
  (4,  102, 'Developer',  10),
  (7,  103, 'Lead',       20),
  (15, 103, 'Analyst',    30),
  (8,  104, 'Lead',       10),
  (9,  104, 'Consultant', 40),
  (10, 104, 'Consultant', 40),
  (11, 104, 'QA',          5);

INSERT INTO salaries_history (history_id, emp_id, salary, effective_date) VALUES
  (1,  2,   90000, '2017-06-15'),
  (2,  2,  105000, '2020-04-01'),
  (3,  2,  120000, '2023-04-01'),
  (4,  4,   70000, '2019-03-20'),
  (5,  4,   82000, '2021-04-01'),
  (6,  4,   95000, '2023-04-01'),
  (7,  5,   60000, '2020-07-01'),
  (8,  5,   70000, '2022-04-01'),
  (9,  6,   72000, '2021-02-15'),
  (10, 9,   80000, '2022-05-10'),
  (11, 9,   90000, '2024-04-01'),
  (12, 10,  62000, '2023-01-09'),
  (13, 10,  60000, '2024-04-01'),
  (14, 11,  75000, '2021-09-30'),
  (15, 11,  88000, '2023-04-01'),
  (16, 11,  98000, '2024-04-01');
```

> [!NOTE]
> The data has deliberate "interesting" cases so the interview queries have something to find:
> Divya (id 13) has **no department**. **Marketing** (dept 6) has **no employees**. Pooja (id 15) has a **NULL city**.
> Priya and Vikram **share a salary** of 95000 (useful for RANK vs DENSE_RANK). Meera (90000) and Neha (98000) **earn more than their managers**.
> Project 105 has **no one assigned**. Amit's salary history shows a **pay decrease**, a data anomaly a tester should notice.

## The data at a glance

<!-- run -->
```sql
SELECT id, first_name, last_name, salary, dept_id, manager_id, hire_date, city
FROM employees
ORDER BY id;
```

| id | first_name | last_name | salary | dept_id | manager_id | hire_date | city |
|---|---|---|---|---|---|---|---|
| 1 | Anita | Sharma | 150000 | 1 | NULL | 2015-04-01 | Bengaluru |
| 2 | Rahul | Verma | 120000 | 1 | 1 | 2017-06-15 | Bengaluru |
| 3 | Priya | Nair | 95000 | 2 | 1 | 2018-01-10 | Pune |
| 4 | Vikram | Singh | 95000 | 1 | 2 | 2019-03-20 | Bengaluru |
| 5 | Sneha | Patil | 70000 | 2 | 3 | 2020-07-01 | Pune |
| 6 | Arjun | Mehta | 72000 | 2 | 3 | 2021-02-15 | Pune |
| 7 | Kavya | Reddy | 65000 | 3 | 1 | 2019-11-05 | Mumbai |
| 8 | Rohan | Das | 85000 | 4 | 1 | 2018-08-25 | Delhi |
| 9 | Meera | Iyer | 90000 | 4 | 8 | 2022-05-10 | Delhi |
| 10 | Amit | Kumar | 60000 | 4 | 8 | 2023-01-09 | Delhi |
| 11 | Neha | Gupta | 98000 | 2 | 3 | 2021-09-30 | Pune |
| 12 | Suresh | Rao | 78000 | 5 | 1 | 2016-12-01 | Mumbai |
| 13 | Divya | Joshi | 55000 | NULL | 7 | 2024-10-01 | Pune |
| 14 | Karan | Malhotra | 72000 | 1 | 2 | 2024-11-20 | Bengaluru |
| 15 | Pooja | Bhatt | 50000 | 3 | 7 | 2024-12-28 | NULL |

<!-- run -->
```sql
SELECT * FROM departments ORDER BY dept_id;
```

| dept_id | dept_name | location |
|---|---|---|
| 1 | Engineering | Bengaluru |
| 2 | QA | Pune |
| 3 | HR | Mumbai |
| 4 | Sales | Delhi |
| 5 | Finance | Mumbai |
| 6 | Marketing | Hyderabad |

The org chart that `manager_id` encodes:

```mermaid
flowchart TD
  A["1 Anita - CTO"] --> R["2 Rahul"]
  A --> P["3 Priya"]
  A --> K["7 Kavya"]
  A --> RO["8 Rohan"]
  A --> S["12 Suresh"]
  R --> V["4 Vikram"]
  R --> KA["14 Karan"]
  P --> SN["5 Sneha"]
  P --> AR["6 Arjun"]
  P --> N["11 Neha"]
  K --> D["13 Divya"]
  K --> PO["15 Pooja"]
  RO --> M["9 Meera"]
  RO --> AM["10 Amit"]
```

> [!TIP]
> In examples that depend on "today" (such as "hired in the last 90 days"), this guide uses the fixed date **2025-01-15** so the results never change. Pinning the date is also good test design: a test that depends on the real clock passes today and fails next month.

# Fundamentals Question Bank

## Beginner

### Q1. What is a database and why should a tester care about it?
A database is an organised, persistent store of data that is managed by a DBMS. Testers care because the UI and the API are only layers on top of it. A screen can show a success message while the database saved wrong or incomplete data. Checking the database confirms that the data was really stored correctly, and that constraints, triggers and migrations behave as intended. It also lets you set up and clean up test data quickly.

### Q2. What is the difference between DBMS and RDBMS?
A DBMS is any software that manages data. An RDBMS stores data in related tables, enforces relationships with primary and foreign keys, supports normalization, constraints and ACID transactions, and uses SQL. Examples: MySQL, PostgreSQL, SQL Server, Oracle.

### Q3. What is SQL? Is it a programming language?
SQL (Structured Query Language) is the standard **declarative** language for relational databases. You say *what* data you want, and the database's optimizer decides *how* to fetch it. Plain SQL is a query language, not a general-purpose programming language. Vendor extensions such as PL/SQL (Oracle) and T-SQL (SQL Server) add variables, loops and procedures.

### Q4. What are a table, row and column?
A table stores data about one entity, such as `employees`. A row is one record, such as one employee. A column is one attribute with a data type, such as `salary INT`.

### Q5. What does ACID stand for?
Atomicity (all or nothing), Consistency (constraints always hold), Isolation (concurrent transactions do not see each other's half-finished work) and Durability (committed data survives crashes).

## Intermediate

### Q6. When would you choose NoSQL over SQL?
Choose NoSQL when the data is semi-structured or changes shape often (product catalogs, event logs), when you need huge horizontal scale and very fast key lookups (sessions, cache), or when the data is naturally a document or a graph. Choose SQL when integrity, relationships and multi-row transactions matter: money, orders, HR records.

### Q7. What is a schema?
A schema has two meanings. (1) The **design**: the tables, columns, types and constraints. (2) A **namespace**: a named container of tables, such as `hr.employees` in PostgreSQL or SQL Server. In MySQL, "schema" and "database" mean the same thing.

### Q8. What is the difference between a primary key and a unique key?
Both prevent duplicate values. A table has **only one primary key**, and it cannot be NULL. A table can have **many unique keys**, and a unique column can usually hold NULLs. SQL Server allows only one NULL in a unique column. PostgreSQL, MySQL, Oracle and SQLite allow many.

## Advanced

### Q9. How does an RDBMS guarantee durability?
Through **write-ahead logging (WAL)** or a redo log. Before a commit is confirmed, the change is written to a log on disk. If the server crashes, it replays the log on restart and recovers every committed transaction. Uncommitted ones are rolled back.

### Q10. What is the CAP theorem and how does it relate to SQL vs NoSQL?
In a distributed system you can fully guarantee only two of **C**onsistency, **A**vailability and **P**artition tolerance at the same time during a network partition. Traditional single-node RDBMSs focus on consistency. Many NoSQL systems choose availability and **eventual consistency** (BASE). For testers this matters: in an eventually consistent system a read right after a write may return old data, so tests need to poll (for example with `expect.poll`) instead of asserting once.

## Scenario-based

### Q11. The UI shows "Employee created" but the employee does not appear in search. How would you investigate?
1. Query the DB: `SELECT * FROM employees WHERE email = 'new.user@hrcorp.com';`
2. If the row is **missing**, the insert failed or was rolled back. Check the API response and server logs, and look for a transaction that was never committed.
3. If the row **exists**, the problem is in the search: a search index (e.g. Elasticsearch) that has not synced yet, a cache, a filter on `dept_id` that excludes NULLs, or a case-sensitive match.
4. Compare the column values with what was entered. Look for trimmed or truncated names, a wrong department or NULLs.

### Q12. Your application uses PostgreSQL for orders and Redis for sessions. What would you check in each?
In PostgreSQL: the business data, its integrity and its relationships. In Redis: that the session key is created at login, has the right TTL and is deleted at logout. Each store needs its own checks.

## Tricky

### Q13. Is SQL case-sensitive?
SQL **keywords** are not (`select` = `SELECT`). **Identifiers** depend on the database. PostgreSQL folds unquoted names to lower case. MySQL table names can be case-sensitive on Linux. **Data comparisons** depend on the collation: MySQL's default collation is case-insensitive (`'abc' = 'ABC'` is true), while PostgreSQL is case-sensitive. This is a common cause of "works on my DB" bugs.

### Q14. Can a table exist without a primary key?
Yes. Most databases allow it, but it is bad design. Without a PK, duplicate rows cannot be told apart, and ORMs and replication tools may break. Staging and log tables sometimes have no PK on purpose.

## Frequently asked

### Q15. Which databases have you worked with, and how did you use them in testing?
Give a concrete answer. For example: "PostgreSQL in my last project. I wrote SELECT queries with joins to validate data after UI and API flows. I seeded test data with INSERT statements in a Playwright worker fixture and cleaned it up in teardown. I also verified a data migration by comparing row counts and checksums between the old and new tables."

## Follow-ups

> [!FOLLOWUP]
> - What is the difference between a database and a schema? (Q7)
> - Why not just trust the API response instead of querying the DB? Because the API can return a success response even when the stored data is wrong, for example after a mapping bug or a failed asynchronous step.
> - Do you have write access to production databases? (The right answer: normally no. Testers use test or staging environments, with read-only access elsewhere.)
