# Data-Driven, Keyword-Driven, Hybrid and BDD

The previous chapter covered linear, modular and library frameworks. This chapter covers the types that separate
**test logic** from **test data** or **test vocabulary**, and how real teams combine them.

## Data-Driven Framework

**What:** the same test logic runs many times with different input and expected output, read from an external source
(JSON, CSV, Excel, database, API).

**Why:** business rules often have many combinations (login rules, coupon types, tax by country). Writing one test per
combination duplicates code; a data table is easier to review and extend. Business analysts can even add rows.

**When:** same flow, many inputs: validation rules, pricing, permissions per role, localisation.

**Where the data lives:**

| Source | Good for | Watch out for |
|---|---|---|
| Inline array in the spec | Small tables (under ~10 rows) | Clutters the spec when it grows |
| JSON file | Typed, nested data; easy `import` | Comments not allowed |
| CSV file | Large flat tables, editable in Excel | Needs parsing; everything is a string |
| Excel (.xlsx) | Non-technical owners | Extra library, binary file diffs badly in Git |
| Database / API | Data that must be fresh or unique | Slower; environment-dependent |
| Builders / faker | Unique data per run | Not a fixed oracle; log the generated values |

```mermaid
flowchart LR
  F["login-cases.json or login-cases.csv"] --> L["Loader: parse and validate"]
  L --> G["for each row: generate a test"]
  G --> T1["test: valid user"]
  G --> T2["test: wrong password"]
  G --> T3["test: locked account"]
```

### Worked Example: Login Rules From JSON and CSV

The data files:

```json
[
  { "id": "valid-user", "username": "alice", "password": "S3cret!", "expected": "Welcome, alice" },
  { "id": "wrong-password", "username": "alice", "password": "nope", "expected": "Invalid username or password" },
  { "id": "locked-account", "username": "bob", "password": "S3cret!", "expected": "Account locked. Contact support" }
]
```

```text
id,username,password,expected
empty-username,,S3cret!,Username is required
empty-password,alice,,Password is required
```

A typed loader. Each row is validated at load time, so a broken data file fails loudly before any browser starts.

```ts
import fs from 'node:fs';

export interface LoginCase {
  id: string;
  username: string;
  password: string;
  expected: string;
}

function assertLoginCase(row: unknown, source: string): LoginCase {
  const r = row as Partial<Record<keyof LoginCase, unknown>>;
  for (const key of ['id', 'username', 'password', 'expected'] as const) {
    if (typeof r[key] !== 'string') {
      throw new Error(`${source}: field "${key}" must be a string in ${JSON.stringify(row)}`);
    }
  }
  return r as LoginCase;
}

export function loadJsonCases(file: string): LoginCase[] {
  const raw: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(raw)) throw new Error(`${file}: expected an array`);
  return raw.map((row) => assertLoginCase(row, file));
}

// Minimal CSV parser: first line is the header, no quoted commas.
// For real-world CSV (quotes, commas in values) use a library such as csv-parse.
export function loadCsvCases(file: string): LoginCase[] {
  const [header, ...lines] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  const columns = header.split(',');
  return lines.map((line) => {
    const values = line.split(',');
    const row = Object.fromEntries(columns.map((c, i) => [c, values[i] ?? '']));
    return assertLoginCase(row, file);
  });
}
```

The spec generates one test per row. The test **title includes the row id**, so the report shows exactly which data
failed, and test names stay unique (Playwright requires unique titles in a file).

<!-- novalidate -->
```ts
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { loadJsonCases, loadCsvCases } from '../src/data/loginCases';

const dataDir = path.join(__dirname, 'data');
const cases = [
  ...loadJsonCases(path.join(dataDir, 'login-cases.json')),
  ...loadCsvCases(path.join(dataDir, 'login-cases.csv')),
];

test.describe('login rules (data-driven)', () => {
  for (const c of cases) {
    test(`login: ${c.id}`, async ({ page }) => {
      await page.goto('/login');
      await page.getByLabel('Username').fill(c.username);
      await page.getByLabel('Password').fill(c.password);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page.getByRole('status')).toHaveText(c.expected);
    });
  }
});
```

> [!OUTPUT]
> Five tests appear in the report:
> `login: valid-user`, `login: wrong-password`, `login: locked-account`, `login: empty-username`, `login: empty-password`.
> When validated against a small fake login page served with `page.setContent`, all 5 passed.

> [!TIP]
> Data is loaded at **collection time** (when Playwright reads the file), not inside the test. That is what makes one
> test per row appear in the report and lets rows run in parallel. Reading data inside a single test and looping would
> produce one giant test that stops at the first failing row.

> [!WARNING]
> Do not let data-driven turn into "data-dumping". If rows need different steps (`if (row.type === 'admin') ...`),
> you have several different tests hidden in one; split them.

### Data-Driven With Inline Typed Data

For small tables, keep the data next to the test. TypeScript checks every row for free.

```ts
import { test, expect } from '@playwright/test';

const shippingCases = [
  { country: 'US', subtotal: 40, expectedShipping: '$5.00' },
  { country: 'US', subtotal: 60, expectedShipping: 'Free' },
  { country: 'CA', subtotal: 60, expectedShipping: '$12.00' },
] as const;

for (const { country, subtotal, expectedShipping } of shippingCases) {
  test(`shipping for ${country} with subtotal ${subtotal}`, async ({ page }) => {
    await page.goto(`/cart?country=${country}&subtotal=${subtotal}`);
    await expect(page.getByTestId('shipping')).toHaveText(expectedShipping);
  });
}
```

## Keyword-Driven Framework

**What:** test steps are written as a table of **keywords** (actions) with arguments, for example
`OpenUrl | /login`, `Fill | Username | alice`, `Click | Sign in`. An **engine** maps each keyword to code. Test
authors who do not code can compose tests from a vocabulary.

**Why it existed:** to let manual testers and business users write automated tests (tools such as Robot Framework,
UFT keyword view, Katalon). **Cost:** you build and maintain an interpreter, debugging is harder, and IDE support
(types, autocomplete, refactoring) is lost.

```mermaid
flowchart LR
  K["Keyword table: rows of keyword, target, value"] --> E["Keyword engine"]
  E --> M["Action map: keyword to function"]
  M --> P["Playwright page and locators"]
  E --> R["Step report: pass or fail per row"]
```

### A Small Keyword Engine in TypeScript

The engine below has a typed keyword list, an **action map** (`Record<Keyword, Handler>`), and runs each row inside
`test.step` so the report shows one step per keyword.

```ts
import { test, expect, type Page } from '@playwright/test';

type Keyword = 'OpenHtml' | 'Fill' | 'Click' | 'Select' | 'AssertText' | 'AssertVisible';

interface Step {
  keyword: Keyword;
  target?: string; // accessible name of the element
  value?: string;
}

type Handler = (page: Page, step: Step) => Promise<void>;

function required(value: string | undefined, field: string, step: Step): string {
  if (value === undefined) throw new Error(`Keyword ${step.keyword} needs "${field}"`);
  return value;
}

// The action map: each keyword is one small, well-tested function.
const actions: Record<Keyword, Handler> = {
  OpenHtml: async (page, s) => { await page.setContent(required(s.value, 'value', s)); },
  Fill: async (page, s) => {
    await page.getByLabel(required(s.target, 'target', s)).fill(required(s.value, 'value', s));
  },
  Click: async (page, s) => {
    await page.getByRole('button', { name: required(s.target, 'target', s) }).click();
  },
  Select: async (page, s) => {
    await page.getByLabel(required(s.target, 'target', s)).selectOption(required(s.value, 'value', s));
  },
  AssertText: async (page, s) => {
    await expect(page.getByTestId(required(s.target, 'target', s))).toHaveText(required(s.value, 'value', s));
  },
  AssertVisible: async (page, s) => {
    await expect(page.getByText(required(s.value, 'value', s))).toBeVisible();
  },
};

async function runKeywords(page: Page, steps: Step[]): Promise<void> {
  for (const [i, s] of steps.entries()) {
    const label = `${i + 1}. ${s.keyword} ${s.target ?? ''} ${s.value ?? ''}`.trim();
    await test.step(label, () => actions[s.keyword](page, s));
  }
}

const transferForm = `
  <form onsubmit="event.preventDefault();
    document.querySelector('[data-testid=result]').textContent =
      'Sent ' + amount.value + ' USD to ' + to.value;">
    <label>To account <select id="to"><option>Savings</option><option>Checking</option></select></label>
    <label>Amount <input id="amount"></label>
    <button>Transfer</button>
    <p data-testid="result"></p>
  </form>`;

// A "test case" is now just data. It could come from a CSV or Excel sheet.
const transferTest: Step[] = [
  { keyword: 'OpenHtml', value: transferForm },
  { keyword: 'Select', target: 'To account', value: 'Checking' },
  { keyword: 'Fill', target: 'Amount', value: '250' },
  { keyword: 'Click', target: 'Transfer' },
  { keyword: 'AssertText', target: 'result', value: 'Sent 250 USD to Checking' },
];

test('keyword-driven: transfer between accounts', async ({ page }) => {
  await runKeywords(page, transferTest);
});
```

> [!OUTPUT]
> `1 passed`. The HTML report shows five steps: `1. OpenHtml ...`, `2. Select To account Checking`,
> `3. Fill Amount 250`, `4. Click Transfer`, `5. AssertText result Sent 250 USD to Checking`.

Why `Record<Keyword, Handler>` matters: if someone adds `'Hover'` to the `Keyword` union, TypeScript refuses to compile
until a handler is written. The compiler enforces that the vocabulary and engine stay in sync.

| Pros of keyword-driven | Cons of keyword-driven |
|---|---|
| Non-coders can compose tests | You maintain an interpreter (parsing, errors, reporting) |
| Vocabulary is reusable across tests | Debugging goes through an extra layer |
| Test cases readable as tables | No IDE autocomplete/refactoring on the table |
| Easy to store in spreadsheets / test management | Complex logic (loops, conditions) is awkward |

> [!NOTE]
> In modern TypeScript teams, page-object methods already act as "keywords" (`loginPage.login(user)`), with full
> type checking. That is why pure keyword-driven frameworks are rare in Playwright projects. Know the concept; do not
> claim you would build one without a strong reason (for example, many non-coding authors).

## Hybrid Framework

**What:** a combination, usually **modular POM + data-driven + utilities + (optional) keyword or BDD layer**. Almost
every real framework is hybrid.

```mermaid
flowchart TB
  S["Specs (or feature files)"] --> D["Data: JSON, CSV, builders"]
  S --> F["Business flows"]
  F --> P["Page objects and components"]
  P --> PW["Playwright"]
  S --> FX["Fixtures: DI for pages, API client, auth"]
  FX --> P
```

A good one-liner: *"Our framework is hybrid: modular page objects and flows, data-driven tests from JSON and builders,
fixtures for dependency injection, and a thin keyword-style layer in the form of reusable flow methods."*

## BDD Framework (Cucumber + Playwright)

**What:** Behaviour-Driven Development is a **collaboration practice**: business, developers and testers agree on
examples written in **Gherkin** (`Given / When / Then`). Automation binds each step sentence to code (step definitions).

**Two common setups with Playwright:**

| Option | How it works | Notes |
|---|---|---|
| `playwright-bdd` package | Generates Playwright test files from `.feature` files; runs with the Playwright runner | Keeps fixtures, parallelism, traces, HTML report |
| `@cucumber/cucumber` + Playwright library | Cucumber is the runner; you launch browsers yourself in hooks | Lose Playwright Test fixtures, retries, sharding unless you rebuild them |

A feature file:

```text
Feature: Fund transfer
  As an account holder I want to move money between my accounts

  Background:
    Given I am logged in as "alice"

  Scenario Outline: Transfer within balance
    When I transfer <amount> USD from "Checking" to "Savings"
    Then I see the message "Transfer complete"
    And my "Checking" balance decreases by <amount>

    Examples:
      | amount |
      | 10     |
      | 250    |
```

Step definitions with `playwright-bdd` (shown for concept; the package is not part of this guide's validation setup,
so check its current docs for exact imports):

<!-- novalidate -->
```ts
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

Given('I am logged in as {string}', async ({ page }, user: string) => {
  await page.goto(`/test-login?user=${user}`);
});

When('I transfer {int} USD from {string} to {string}', async ({ page }, amount: number, from: string, to: string) => {
  await page.getByLabel('From').selectOption(from);
  await page.getByLabel('To').selectOption(to);
  await page.getByLabel('Amount').fill(String(amount));
  await page.getByRole('button', { name: 'Transfer' }).click();
});

Then('I see the message {string}', async ({ page }, text: string) => {
  await expect(page.getByRole('status')).toHaveText(text);
});
```

| Pros of BDD | Cons of BDD |
|---|---|
| Shared language with business; examples become specs | Extra layer of indirection (feature, step, page, Playwright) |
| Living documentation readable by non-coders | Step definition sprawl and duplicate sentences |
| Forces clear acceptance criteria before coding | Pointless if business never reads or writes features |
| Scenario Outline gives data-driven tables | Regex/expression mismatches are a new failure type |

> [!WARNING]
> BDD without collaboration is just "Gherkin as a slower programming language". If only testers read the feature files,
> plain Playwright tests with good `test.step` names give the same readability with less overhead.

## Framework Types Compared

| Type | Core idea | Reuse | Who writes tests | Maintenance | Best for |
|---|---|---|---|---|---|
| Linear | Steps in sequence | None | Anyone | Very high | POCs, learning |
| Modular | Functions per app area | Medium | Coders | Medium | Small/medium suites |
| Library architecture | Shared versioned libraries | High (cross-project) | Coders | Medium | Many teams/products |
| Data-driven | Logic separated from data | High for data | Coders + data owners | Low per new case | Many input combinations |
| Keyword-driven | Steps as keyword tables | High for vocabulary | Non-coders | Engine is costly | Large non-coding teams |
| Hybrid | Mix of the above | High | Coders | Low-medium | Almost all real projects |
| BDD | Gherkin specs bound to code | Medium (steps) | Business + coders | Medium-high | Teams practising BDD |

## Question Bank: Framework Types

### Beginner

### Q1. What is a data-driven framework?

A framework where the same test logic runs with many data sets read from an external source such as JSON, CSV, Excel
or a database. Logic is written once; adding a case means adding a row.

### Q2. What is a keyword-driven framework?

Test steps are expressed as keywords with arguments (`Click | Sign in`) in a table. An engine maps keywords to
code. It lets non-programmers compose tests from a fixed vocabulary.

### Q3. What is a hybrid framework?

A combination of approaches, typically modular page objects plus data-driven tests, utilities and sometimes keywords
or BDD. Most real frameworks are hybrid.

### Q4. What is BDD?

Behaviour-Driven Development: a collaboration practice where business, devs and testers agree on behaviour using
concrete examples in Given/When/Then format. The scenarios are then automated through step definitions.

### Intermediate

### Q5. How do you implement data-driven tests in Playwright?

Load the data at module level (import JSON or parse CSV), loop over rows and call `test()` inside the loop with a
unique title containing the row id. Each row becomes a separate test in the report and can run in parallel. Validate
the data when loading it.

### Q6. Why generate one test per row instead of looping inside one test?

Separate tests give separate results, retries, traces and parallelism. A loop inside one test stops at the first
failure (unless you use soft assertions) and hides which rows passed.

### Q7. JSON vs CSV vs Excel for test data?

JSON is typed and nested and imports directly in TypeScript. CSV suits large flat tables and is editable in a
spreadsheet, but values are strings and need parsing. Excel is friendly for business users but needs a library and
diffs badly in Git. I prefer JSON or TypeScript data, CSV when a business owner maintains the table.

### Q8. What is a Scenario Outline?

A Gherkin scenario template run once per row of its `Examples` table, which is the BDD form of data-driven testing.

### Advanced

### Q9. How do you guarantee the keyword table and the engine stay in sync?

Make the keyword a TypeScript union type and the action map a `Record<Keyword, Handler>`. Adding a keyword without a
handler fails compilation. When rows come from CSV, validate each keyword against the union at load time.

### Q10. Compare playwright-bdd with running Cucumber as the runner.

`playwright-bdd` converts features into Playwright tests, so you keep Playwright Test features: fixtures, parallel
workers, retries, sharding, traces and the HTML report. With `@cucumber/cucumber` as the runner, you must launch
browsers, manage contexts, retries and reports yourself in hooks and World objects.

### Q11. When would you not choose BDD?

When business stakeholders will not read or write scenarios, when the team is small and technical, or when tests are
mostly technical (API contracts, performance). The Gherkin layer then adds cost without collaboration benefit.

### Scenario-Based

### Q12. A business analyst wants to add pricing test cases herself, without writing code. What do you set up?

A data-driven test whose rows come from a CSV (or a JSON file she edits through a simple template) with columns such as
product, quantity, coupon and expected total. The loader validates every row and the test title includes the row id.
She raises a PR with new rows; CI runs them.

### Q13. Your BDD suite has 900 step definitions and many near-duplicates. How do you fix it?

Standardise the step vocabulary (a short glossary), use parameters (`{string}`, `{int}`) instead of copies, move logic
from steps into page objects and flows so steps become one-liners, delete unused steps (most tools can report them),
and review new steps in PRs.

### Tricky

### Q14. Is keyword-driven the same as using page-object methods?

They share the idea of a reusable vocabulary. The difference is where tests are written: keyword-driven tests are
data (tables) interpreted at runtime; page-object methods are typed code checked by the compiler. Page-object methods
are effectively "typed keywords".

### Q15. Does BDD mean writing tests in Gherkin?

No. BDD is about conversations and shared examples. Gherkin plus Cucumber is one way to automate those examples.
You can practise BDD and still write the automation in plain Playwright tests.

### Frequently Asked

### Q16. Which framework type have you used and why?

Answer honestly and with a reason, for example: "Hybrid: POM with flows for maintainability, data-driven tests for
pricing and validation rules from JSON, fixtures for DI. We did not use Cucumber because business stakeholders did not
review feature files, so it would only add a layer."

### Follow-ups

> [!FOLLOWUP]
> - "How do you handle unique data in data-driven tests running in parallel?" - add a unique suffix per test (worker
>   index plus timestamp) or create data via API inside the test.
> - "How do you read Excel in Node?" - with a library that parses `.xlsx`; convert to typed objects and validate.
> - "How do you debug a failing keyword test?" - step names per keyword plus trace viewer show which row failed.
