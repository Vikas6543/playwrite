# Database Testing

## What to verify

| Area | Checks | Example |
|---|---|---|
| Data integrity | The UI/API action stored exactly the right values | After "Update profile", the `employees` row has the new city and nothing else changed |
| Constraints | PK, FK, UNIQUE, NOT NULL, CHECK are enforced | Duplicate email rejected with a friendly message, not a 500 |
| Business rules in the DB | Procedures, triggers, defaults, computed columns | A salary change writes a history row |
| Transactions | All-or-nothing behaviour | A failed payment leaves no half-created order |
| Data mapping | UI field ↔ API field ↔ DB column | "Joining date" on screen = `hire_date` in the DB, in the right format and time zone |
| Migrations | Schema changes keep the data correct | A new NOT NULL column got a sensible backfill |
| Security | Permissions, SQL injection, sensitive data | The reporting user can't read salaries; passwords are hashed |
| Performance | Query plans, indexes, volume | Search stays under 300 ms with 5 million rows |
| Data quality | Orphans, duplicates, impossible values | No negative salaries; no orders without customers |

## The three-layer check

```mermaid
flowchart TB
  U["UI: user updates city to Chennai"] --> A["API: PUT /employees/5 returns 200 with city Chennai"]
  A --> D["DB: employees.city = 'Chennai' for id 5, updated_at changed, others untouched"]
```

A green UI and a 200 API response don't prove the data is right. Typical bugs found only in the database:
- the value is saved to the wrong row;
- whitespace isn't trimmed;
- the time zone is shifted;
- a soft delete is not set;
- an audit row is missing;
- duplicates are created on double-click.

## Data quality queries testers keep handy

<!-- run -->
```sql
-- duplicates by business key (should be empty)
SELECT email, COUNT(*) AS cnt
FROM employees
GROUP BY email
HAVING COUNT(*) > 1;
```

| email | cnt |
|---|---|
| (no rows) |  |

<!-- run -->
```sql
-- impossible or suspicious values
SELECT 'hired in the future' AS issue, COUNT(*) AS cnt FROM employees WHERE hire_date > '2025-01-15'
UNION ALL
SELECT 'missing city', COUNT(*) FROM employees WHERE city IS NULL OR TRIM(city) = ''
UNION ALL
SELECT 'no department', COUNT(*) FROM employees WHERE dept_id IS NULL
UNION ALL
SELECT 'manager is self', COUNT(*) FROM employees WHERE manager_id = id
UNION ALL
SELECT 'salary below latest history', COUNT(*)
FROM employees e
WHERE e.salary < (SELECT h.salary FROM salaries_history h
                  WHERE h.emp_id = e.id ORDER BY h.effective_date DESC LIMIT 1);
```

| issue | cnt |
|---|---|
| hired in the future | 0 |
| missing city | 1 |
| no department | 1 |
| manager is self | 0 |
| salary below latest history | 0 |

## Migration testing

1. **Before**: take row counts and checksums or aggregates of the key tables, and a sample of records.
2. **Run** the migration on a production-like copy, including on a large data volume to measure the time.
3. **After**: compare counts, aggregates (`SUM(salary)`), samples, and run full reconciliation joins (FULL OUTER JOIN / EXCEPT on business keys).
4. Check new constraints, defaults and backfilled values, indexes and permissions.
5. Run the application's regression suite against the migrated database.
6. Test the **rollback** script, and that the old application version still works if the deploy is reversed (backward-compatible migrations).

## SQL injection testing

```text
Input in a search box:    ' OR '1'='1
Vulnerable query built by string concatenation:
  SELECT * FROM users WHERE name = '' OR '1'='1'     -- returns every user
```

Test with classic payloads (`'`, `' OR '1'='1' --`, `'; DROP TABLE x; --`) in inputs and API parameters. Expected: no SQL error leaked in the response, no extra data returned, and the input is treated as plain text. The fix is **parameterised queries**, which is also how your test helpers should query the database (below).

# Database Checks in a Playwright + TypeScript Framework

## When to touch the database from tests

| Do | Avoid |
|---|---|
| Seed specific test data fast (or better, use APIs that create it) | Making every UI test depend on direct DB access |
| Verify that an action persisted correctly when the UI/API doesn't show the detail | Asserting on internal columns that change often |
| Clean up data created by tests | Running tests against production databases |
| Data-quality and migration checks | Hard-coding SQL in spec files: keep it in a DB helper or repository layer |

## A database helper (PostgreSQL example)

Install the driver in your framework (`npm i pg` and `npm i -D @types/pg`). MySQL uses `mysql2`, and SQL Server uses `mssql`, with the same pattern.

```ts
// src/db/db-client.ts
import { Pool, type QueryResultRow } from 'pg';

export class DbClient {
  private static pool: Pool | undefined;

  private static getPool(): Pool {
    if (!DbClient.pool) {
      DbClient.pool = new Pool({
        connectionString: process.env.DB_URL,   // from env/CI secrets, never hard-coded
        max: 5,
      });
    }
    return DbClient.pool;
  }

  /** Parameterised query: values are sent separately, never concatenated into SQL. */
  static async query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await DbClient.getPool().query<T>(sql, params);
    return result.rows;
  }

  static async one<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T> {
    const rows = await DbClient.query<T>(sql, params);
    if (rows.length !== 1) throw new Error(`Expected 1 row, got ${rows.length} for: ${sql}`);
    return rows[0]!;
  }

  static async close(): Promise<void> {
    await DbClient.pool?.end();
    DbClient.pool = undefined;
  }
}
```

> [!WARNING] Never build SQL with template strings from test data: `` `SELECT * FROM users WHERE email = '${email}'` ``. Use placeholders (`$1` in PostgreSQL, `?` in MySQL, `@p` in SQL Server). It prevents injection, quoting bugs with names like O'Brien, and type mistakes.

## A repository layer with typed rows

```ts
// src/db/employee-repo.ts
import { DbClient } from './db-client';

export interface EmployeeRow {
  id: number;
  first_name: string;
  email: string;
  city: string | null;
  salary: number;
  dept_id: number | null;
}

export const EmployeeRepo = {
  findByEmail(email: string) {
    return DbClient.query<EmployeeRow>('SELECT id, first_name, email, city, salary, dept_id FROM employees WHERE email = $1', [email]);
  },
  async insert(e: Omit<EmployeeRow, 'id'> & { last_name: string; hire_date: string }): Promise<number> {
    const row = await DbClient.one<{ id: number }>(
      `INSERT INTO employees (first_name, last_name, email, salary, dept_id, city, hire_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [e.first_name, e.last_name, e.email, e.salary, e.dept_id, e.city, e.hire_date],
    );
    return row.id;
  },
  async deleteById(id: number): Promise<void> {
    await DbClient.query('DELETE FROM employees WHERE id = $1', [id]);
  },
};
```

## A fixture that seeds and cleans up

```ts
// src/fixtures/db-fixtures.ts
import { test as base } from '@playwright/test';
import { EmployeeRepo, type EmployeeRow } from '../db/employee-repo';
import { DbClient } from '../db/db-client';

type DbFixtures = { seededEmployee: EmployeeRow };
type DbWorkerFixtures = { db: typeof DbClient };

export const test = base.extend<DbFixtures, DbWorkerFixtures>({
  db: [async ({}, use) => {
    await use(DbClient);
    await DbClient.close();                      // close the pool when the worker ends
  }, { scope: 'worker' }],

  seededEmployee: async ({ db: _db }, use, testInfo) => {
    const email = `auto_${testInfo.workerIndex}_${Date.now()}@test.com`;
    const id = await EmployeeRepo.insert({
      first_name: 'Auto', last_name: 'Tester', email, salary: 60000,
      dept_id: 2, city: 'Pune', hire_date: '2025-01-15',
    });
    await use({ id, first_name: 'Auto', email, city: 'Pune', salary: 60000, dept_id: 2 });
    await EmployeeRepo.deleteById(id);           // cleanup runs even if the test fails
  },
});
export { expect } from '@playwright/test';
```

## A UI test verified against the database

```ts
// tests/ui/profile-db.spec.ts
import { test, expect } from '../../src/fixtures/db-fixtures';
import { EmployeeRepo } from '../../src/db/employee-repo';

test('changing the city in the profile is saved to the database', async ({ page, seededEmployee }) => {
  await page.goto(`/employees/${seededEmployee.id}/edit`);
  await page.getByLabel('City').fill('  Chennai ');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toHaveText('Profile updated');

  // the DB write may be asynchronous (queue, eventual consistency): poll instead of reading once
  await expect.poll(async () => (await EmployeeRepo.findByEmail(seededEmployee.email))[0]?.city, {
    message: 'city should be saved trimmed',
    timeout: 10_000,
  }).toBe('Chennai');

  const [row] = await EmployeeRepo.findByEmail(seededEmployee.email);
  expect(row).toMatchObject({ salary: 60000, dept_id: 2 });   // other fields untouched
});
```

## Comparing a UI report with SQL

```ts
test('department headcount widget matches the database', async ({ page, db }) => {
  const rows = await db.query<{ dept_name: string; headcount: string }>(`
    SELECT d.dept_name, COUNT(e.id) AS headcount
    FROM departments d LEFT JOIN employees e ON e.dept_id = d.dept_id
    GROUP BY d.dept_name ORDER BY d.dept_name`);

  await page.goto('/reports/headcount');
  for (const r of rows) {
    await expect(page.getByRole('row', { name: new RegExp(`^${r.dept_name}\\b`) }))
      .toContainText(String(Number(r.headcount)));   // pg returns COUNT as a string (bigint)
  }
});
```

> [!TIP] Driver surprises worth knowing: PostgreSQL's `pg` returns `COUNT(*)` and `BIGINT` values as **strings** (to avoid precision loss), and `NUMERIC` as strings too. `DATE` and `TIMESTAMP` become JavaScript `Date` objects in the Node process's time zone. Convert values explicitly in the repository layer so tests compare like with like.

## Test data strategy and isolation

| Strategy | How | Trade-off |
|---|---|---|
| Create per test, delete after | Fixtures (above) | Isolated and parallel-safe; slower |
| Unique data per run | Emails or IDs with a run ID or worker index | Works on shared environments |
| Transaction rollback | Start a transaction, run, roll back | Only works when the app uses the same connection — rarely the case for UI tests |
| Restore a snapshot | Reset the DB from a dump or container image before the suite | Clean, but slow and environment-wide |
| Seed scripts in a setup project | Run SQL or API seeding once per run | Fast; tests must not modify the shared seed data |

# Database Testing Question Bank

## Beginner

### Q1. What is database testing?
Verifying the data layer: stored data is correct and complete, constraints and business rules are enforced, transactions behave atomically, migrations preserve data, and access and performance are acceptable.

### Q2. Why check the database if the UI shows a success message?
The UI can be correct while the data is wrong: a wrong row is updated, values are truncated, a time zone is shifted, audit or history rows are missing, or duplicates are created. The DB check verifies what was actually persisted.

## Intermediate

### Q3. How do you connect to a database from a Playwright TypeScript framework?
With a Node driver (`pg`, `mysql2`, `mssql`) wrapped in a small client class with a connection pool. Credentials come from environment variables. Queries are parameterised, and typed repository functions are used by fixtures and tests.

### Q4. How do you keep DB-dependent tests parallel-safe?
Each test creates its own uniquely identified data (worker index or timestamp), never modifies shared seed data, and cleans up in fixture teardown. Assertions query by that unique key.

### Q5. What is SQL injection, and how do you test for it?
Untrusted input changing the structure of a SQL statement. Test inputs and parameters with payloads (`' OR '1'='1' --`) and check that no extra data, no SQL errors and no behaviour change occur. The fix is parameterised queries and least-privilege DB users.

## Advanced

### Q6. How do you test a database migration?
Baseline counts and aggregates, run the migration on a production-like copy, then reconcile (counts, sums, FULL OUTER JOIN/EXCEPT on keys), check new constraints and backfills, run regression, measure duration, and test the rollback and backward compatibility.

### Q7. The DB write happens asynchronously via a queue. How do you assert on it without flakiness?
Poll with a timeout (`expect.poll`) until the expected value appears, instead of reading once or sleeping. Also test the failure path: what happens if the consumer is down.

## Scenario-based

### Q8. Users sometimes get two identical orders after double-clicking "Place order". How do you investigate and test the fix?
- In the DB, find duplicates by user and items within seconds of each other (`GROUP BY ... HAVING COUNT(*) > 1`).
- Fix options: disable the button after the first click, use an idempotency key in the API, and/or a unique constraint on the idempotency key.
- Test: fire two parallel requests with the same key and expect one order, plus a UI double-click test.

### Q9. A report total doesn't match the sum of the rows on screen. What could be wrong?
A fan-out join double-counting, a different filter (status, date range, time zone) in the summary vs detail query, rounding at different steps, NULLs excluded in one and not the other, or a stale cache or materialized view.

## Tricky

### Q10. Should UI tests insert data directly into the database?
Prefer APIs for setup, because they apply the same validation and side effects as real usage. Direct inserts are faster, but they can create states the application never creates, and they couple tests to the schema. Use them deliberately, e.g. for legacy data or large volumes.

## Follow-ups

> [!FOLLOWUP]
> - Which DB user should tests use? A dedicated least-privilege account: read access for verification, write access only where seeding needs it.
> - How do you test stored procedures from automation? Call them through the driver with parameters, then assert on the result sets and the resulting table state.
> - What about NoSQL (MongoDB)? The same principles: verify documents via the official driver, with unique data per test and cleanup.
