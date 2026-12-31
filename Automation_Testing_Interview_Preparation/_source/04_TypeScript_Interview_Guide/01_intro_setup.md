# TypeScript for Automation Testers

## Why TypeScript Matters in an SDET Interview

Playwright's own documentation, its code generator and most job descriptions for "Playwright Automation Engineer" or "SDET" assume **TypeScript**. TypeScript (TS) is JavaScript plus a **static type system**: you describe the shape of your data (a user, a page object, an API response, a config object) and the compiler checks every line of code against that description **before the test runs**.

A test suite is a long-lived codebase. Hundreds of tests call the same page objects, helpers and API clients. When someone renames a method, changes a payload field or forgets an `await`, plain JavaScript only finds out when a test fails at 2 a.m. in CI. TypeScript finds it in your editor, in seconds.

| Problem in a JavaScript test suite | How TypeScript helps |
|---|---|
| `loginPage.loginAs(user)` was renamed to `login()`; 40 tests break at runtime | Every caller turns red in the editor immediately; rename is safe with "Rename Symbol" |
| API payload field `firstName` typed as `firstname` | Object literal is checked against the `CreateUserRequest` interface |
| A helper sometimes returns `undefined` and a test crashes with "Cannot read properties of undefined" | `strictNullChecks` forces you to handle the `undefined` case |
| Nobody knows what a fixture provides | `test.extend<MyFixtures>()` documents and autocompletes every fixture |
| Wrong environment name `'stagging'` | A union type `'dev' \| 'qa' \| 'staging'` rejects the typo |
| New joiner does not know which options a helper accepts | IntelliSense shows the parameter types and JSDoc |

> [!INTERVIEW]
> "I use TypeScript because a test framework is a product with many contributors. Types give me autocomplete for page objects and fixtures, catch typos in test data and payloads at compile time, and make refactoring safe. Playwright runs `.ts` files directly, so there is no extra build step for running tests; we still run `tsc --noEmit` in CI because Playwright does not type-check."

### What TypeScript does NOT do

TypeScript types **disappear at runtime**. After compilation (or Playwright's on-the-fly transpilation) only JavaScript is left. That has three consequences you must be able to explain in an interview:

1. Types do not validate data coming from outside: an API response, a JSON file, `process.env`. For that you need **runtime validation** (zod, ajv, or type guards). Covered in the API typing chapter.
2. Types do not make code faster or slower. The emitted JavaScript is the same.
3. Types do not replace assertions. `const total: number = await getTotal()` does not prove the total is correct.

```mermaid
flowchart TB
  A["checkout.spec.ts (TypeScript)"] --> B["Type checker (tsc --noEmit)"]
  B -->|"errors shown in editor / CI"| C["Developer fixes code"]
  A --> D["Playwright transform (strips types)"]
  D --> E["Plain JavaScript"]
  E --> F["Node.js runs the test"]
```

The two paths are independent: Playwright's runner uses the lower path (strip types, run). The type checker is the upper path. A project that never runs `tsc` gets **no** type safety at runtime, only editor squiggles.

## Where TypeScript Appears in a Playwright Project

| TypeScript feature | Where you meet it in a Playwright framework |
|---|---|
| Interfaces / type aliases | API payloads, test data, environment config, user roles |
| Union and literal types | `'chromium' \| 'firefox'`, environment names, HTTP methods |
| Classes and access modifiers | Page Object Model, `BasePage`, API clients |
| Abstract classes | `abstract class BasePage` with an abstract `path` or `isLoaded()` |
| Generics | `test.extend<MyFixtures>()`, `apiClient.get<User>()`, data builders |
| Utility types | `Partial<User>` for overrides, `Omit<User, 'id'>` for create payloads |
| Narrowing and type guards | Checking API responses, handling `null` from `getAttribute()` |
| `as const` / `satisfies` | Route maps, test tags, typed config objects |
| Declaration files | Typing `process.env`, custom matchers, untyped JS libraries |
| Strict mode | Prevents `undefined` crashes in helpers |

## How This Guide Is Organised

Each chapter explains a TypeScript feature (what, why, when, where, how), shows code taken from real automation work (login pages, carts, booking APIs, HR portals), shows **real compiler errors** where an error teaches something, and ends with a question bank.

> [!NOTE]
> Every TypeScript snippet in this guide was type-checked with **TypeScript 7.1** (`strict` mode) and **@playwright/test 1.66** type definitions. Where a snippet deliberately fails, the comment `// error TSxxxx: ...` shows the exact message printed by `tsc`. Some long messages have a second explanatory line; only the first line is shown.

# Setup, the Compiler and tsconfig.json

## Installing TypeScript in a Playwright Project

`npm init playwright@latest` creates a TypeScript project for you. It installs `@playwright/test` but **not** the `typescript` package, because the Playwright runner does not need it. You add TypeScript yourself to get the `tsc` type checker:

```bash
npm init playwright@latest          # choose TypeScript
npm install -D typescript @types/node
npx tsc --version                   # Version 7.1.2 in this guide
npx tsc --init                      # creates a tsconfig.json with recommended defaults
```

| Package | Why you need it |
|---|---|
| `@playwright/test` | Test runner + its own type definitions (`Page`, `Locator`, `test`, `expect`) |
| `typescript` | The `tsc` compiler / type checker, used in the editor and CI |
| `@types/node` | Types for `process`, `fs`, `path`, `Buffer` (Playwright types also reference them) |

### TypeScript 7 in one paragraph

TypeScript 7 is the **native port** of the compiler (rewritten in Go, often called "Project Corsa"). It type-checks the same language as TypeScript 5.x but is roughly ten times faster on large projects. TypeScript 6.0 deprecated many old options and TypeScript 7 **removed** them, and several defaults changed. If you copy a tsconfig from an old blog post, TS 7 may refuse it. The table below shows what changed; interviewers increasingly ask about it because teams are upgrading.

| Option | TypeScript 5.x | TypeScript 7.x |
|---|---|---|
| `strict` default | `false` | `true` |
| `types` default | all packages in `node_modules/@types` | `[]` (nothing) — you must list `"types": ["node"]` |
| `target` default | `ES5` (`ES3` earlier) | `es2026` (latest); `ES5` is removed |
| `esModuleInterop` | default `false` | always `true`; setting `false` is an error |
| `moduleResolution: "node"` / `"node10"` / `"classic"` | allowed (node10 was the common default) | removed: use `nodenext`, `node16` or `bundler` |
| `baseUrl` | common for path aliases | removed: use `paths` with relative entries `"./src/*"` |
| `module: amd / umd / system`, `outFile` | allowed | removed |
| `downlevelIteration`, `alwaysStrict: false` | allowed | removed |

The real errors TS 7 prints for removed options:

```text
tsconfig.json(1,40): error TS5102: Option 'baseUrl' has been removed. Please remove it from your configuration.
  Use '"paths": {"*": ["./*"]}' instead.
tsconfig.json(1,76): error TS5108: Option 'moduleResolution=node10' has been removed. Please remove it from your configuration.
tsconfig.json(1,93): error TS5108: Option 'target=ES5' has been removed. Please remove it from your configuration.
tsconfig.json(1,119): error TS5108: Option 'esModuleInterop=false' has been removed. Please remove it from your configuration.
```

> [!WARNING]
> The most common surprise after upgrading to TypeScript 7: `error TS2591: Cannot find name 'process'. Do you need to install type definitions for node?` even though `@types/node` is installed. In TS 7 the `types` option defaults to an empty list, so add `"types": ["node"]` to `compilerOptions`. Without it you even get errors inside Playwright's own `types.d.ts` (it references `Buffer`, `fs` and `stream`) unless `skipLibCheck` is on.

## A Recommended tsconfig.json for Playwright

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "types": ["node"],
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "noEmit": true,
    "paths": {
      "@pages/*": ["./src/pages/*"],
      "@fixtures/*": ["./src/fixtures/*"],
      "@data/*": ["./test-data/*"]
    }
  },
  "include": ["tests/**/*.ts", "src/**/*.ts", "playwright.config.ts"]
}
```

### Option by option

| Option | What it does | Why for a test project |
|---|---|---|
| `target` | Which JavaScript version the emitted code / available syntax targets; also picks the default `lib` | Node 20+ supports ES2022+ natively, so no down-levelling |
| `module` | Which module system the output uses (`nodenext`, `commonjs`, `esnext`, `preserve`) | `nodenext` follows Node's real rules: a file is ESM or CJS based on `package.json` `"type"` and the file extension |
| `moduleResolution` | How `import '...'` is resolved to a file | `nodenext` with `module: nodenext`; `bundler` when another tool (Vite, esbuild) resolves imports and you do not want to write `.js` extensions |
| `strict` | Turns on the whole strict family (next table) | Catches `undefined` bugs; default `true` in TS 7 but keep it explicit |
| `noUncheckedIndexedAccess` | `arr[0]` and `record[key]` become `T \| undefined` | Forces you to handle "row not found" / "missing key" cases |
| `noImplicitOverride` | Overridden methods must say `override` | Safe `BasePage` refactors |
| `types` | Which global `@types` packages are loaded | Must include `"node"` in TS 7 |
| `resolveJsonModule` | Allows `import users from './users.json'` with inferred types | Typed test data |
| `skipLibCheck` | Do not type-check `.d.ts` files in `node_modules` | Faster; avoids errors from third-party typings you cannot fix |
| `noEmit` | Type-check only, do not write `.js` files | Playwright runs the `.ts` itself; `tsc` is just the checker |
| `paths` | Import aliases such as `@pages/LoginPage` | Avoids `../../../pages`; Playwright's loader honours `paths` from tsconfig |
| `include` | Which files belong to the project | Tests, framework code and the config file |

> [!NOTE]
> `paths` entries are resolved **relative to the tsconfig file** (since `baseUrl` is gone in TS 7). In TS 5.x many projects wrote `"baseUrl": "."` plus `"@pages/*": ["src/pages/*"]`; in TS 7 write `"./src/pages/*"` and drop `baseUrl`.

### The strict family at a glance

`"strict": true` is a shortcut that enables all of these (each can still be switched off individually):

| Flag | What it catches | Automation example |
|---|---|---|
| `noImplicitAny` | Parameters/variables whose type cannot be inferred become an error instead of silent `any` | `function login(user) {}` must type `user` |
| `strictNullChecks` | `null`/`undefined` are separate types that must be handled | `await locator.getAttribute('href')` is `string \| null` |
| `strictFunctionTypes` | Function parameters are checked contravariantly | Passing a callback that expects a narrower type |
| `strictBindCallApply` | `fn.call/apply/bind` arguments are type-checked | Rare in tests |
| `strictPropertyInitialization` | Class properties must be initialised in the constructor | Page object fields like `readonly submit: Locator` |
| `noImplicitThis` | `this` with an implicit `any` type is an error | Old-style `function` callbacks |
| `useUnknownInCatchVariables` | `catch (e)` gives `e: unknown` instead of `any` | Must narrow before `e.message` |
| `alwaysStrict` | Emits `"use strict"` | In TS 7 it is always on and cannot be disabled |
| `strictBuiltinIteratorReturn` | Built-in iterators return `undefined`, not `any`, when done | Iterating `Map` entries manually |

A full chapter later walks through each flag with errors and fixes.

## How Playwright Runs TypeScript Without tsc

When you run `npx playwright test`, Playwright loads `playwright.config.ts` and every `*.spec.ts` through its **own transform** (Babel-based). That transform **removes the type annotations** and converts module syntax if needed. It does **not** run the type checker.

```mermaid
sequenceDiagram
  participant CLI as "npx playwright test"
  participant Loader as "Playwright TS loader"
  participant Node as "Node.js worker"
  CLI->>Loader: load login.spec.ts
  Loader->>Loader: strip types, apply tsconfig paths
  Loader->>Node: plain JavaScript
  Node->>Node: run test, report pass or fail
  Note over Loader: no type checking happens here
```

Consequences:

| Fact | Consequence |
|---|---|
| Playwright strips types but does not check them | A test with a type error **still runs** and may pass |
| It reads `paths` from the nearest tsconfig | Aliases like `@pages/*` work at runtime without extra tools |
| You can point to a specific tsconfig | `tsconfig: './tsconfig.test.json'` in `playwright.config.ts` |
| It does not need the `typescript` package | Type checking is your responsibility |

So this test runs and passes even though it is wrong TypeScript:

```ts
import { test, expect } from '@playwright/test';

test('cart badge shows quantity', async ({ page }) => {
  await page.setContent('<span id="badge">2</span>');
  const count: number = await page.locator('#badge').textContent(); // error TS2322: Type 'string | null' is not assignable to type 'number'.
  expect(Number(count)).toBe(2);
});
```

At runtime `count` is the string `"2"`, `Number("2")` is `2`, the assertion passes, and nobody notices the type lie until a later refactor depends on `count` being a number.

### Why you still run tsc --noEmit in CI

```bash
npx tsc --noEmit            # type-check the whole project, write nothing
npx playwright test         # then run the tests
```

```yaml
# GitHub Actions step (pipelines are covered in guide 08)
- name: Type check
  run: npx tsc --noEmit
- name: Run Playwright tests
  run: npx playwright test
```

| Reason | Explanation |
|---|---|
| Fail fast | `tsc` takes seconds; a broken refactor fails the build before browsers start |
| Catches errors in code paths that no test executed this run | Tests filtered by tag, skipped tests, rarely used helpers |
| Protects page objects and fixtures shared by many teams | A changed method signature breaks the build, not 40 tests at runtime |
| Keeps the editor and CI in sync | What is red in VS Code is red in CI |

> [!TIP]
> Add a script: `"typecheck": "tsc --noEmit"` in `package.json` and a pre-commit hook (husky / lint-staged) that runs it. Combine with ESLint's `@typescript-eslint/no-floating-promises` rule to catch missing `await`, which `tsc` alone does not report.

## Running TypeScript Outside Playwright

Sometimes you write a utility script (seed test data, clean up users) outside the test runner.

| Option | How | Notes |
|---|---|---|
| Node.js type stripping | `node seed.ts` | Node 23.6+ / 24 strips "erasable" types natively; does not support `enum`, `namespace`, parameter properties unless `--experimental-transform-types`; no type checking |
| `tsx` | `npx tsx seed.ts` | esbuild-based, fast, no type checking |
| `tsc` then `node` | `tsc` to `dist/` then `node dist/seed.js` | Classic build; slower but checked |

> [!TIP]
> If you want your code to stay runnable by Node's native type stripping, enable `"erasableSyntaxOnly": true`. Then `tsc` rejects syntax that has runtime meaning: `enum`, `namespace` with values, and constructor **parameter properties** (`constructor(private page: Page)`). This is one more reason teams move from enums to `as const` objects.

## Question Bank: Why TypeScript and Setup

### Beginner

#### Q1. What is TypeScript and how is it related to JavaScript?
TypeScript is a superset of JavaScript that adds static types. Any valid JavaScript is (almost always) valid TypeScript. The TypeScript compiler checks the types and then removes them, producing plain JavaScript that runs in Node.js or the browser. In a Playwright project the runner strips the types on the fly.

#### Q2. Why do automation teams choose TypeScript for Playwright?
Autocomplete for page objects, fixtures and the Playwright API; compile-time detection of typos in method names, test data and API payloads; safe refactoring across hundreds of tests; and self-documenting code (a function signature says exactly what it needs). Playwright also generates TypeScript by default (codegen, `npm init playwright`).

#### Q3. Does TypeScript make tests run faster?
No. Types are erased; the JavaScript that runs is the same. TypeScript makes **development** faster and safer, not execution.

#### Q4. What is tsconfig.json?
The project file for the TypeScript compiler: which files to include and which compiler options (strictness, target, module system, path aliases) to use. Editors and `tsc` read it; Playwright reads its `paths`.

#### Q5. What does `tsc --noEmit` do?
It runs the full type check but writes no `.js` files. In a Playwright project this is the standard way to type-check because the runner executes the `.ts` files itself.

### Intermediate

#### Q6. Does Playwright type-check my tests?
No. Playwright transpiles TypeScript (strips types) and runs it. A test with type errors still runs. Type checking must be done separately with `tsc --noEmit`, usually as a CI step before the tests and in the editor.

#### Q7. What is the difference between `target` and `module`?
`target` controls the JavaScript **language level** (ES2022 classes, optional chaining etc.) and the default `lib`. `module` controls the **module format** of the output (`import`/`export` vs `require`) and, with `nodenext`, how TypeScript decides whether a file is ESM or CommonJS.

#### Q8. When would you use `moduleResolution: bundler` instead of `nodenext`?
`nodenext` mirrors Node's rules exactly (for ESM you must write `.js` extensions in relative imports). `bundler` is for code processed by a tool that resolves imports itself (Vite, esbuild, Playwright component testing); it allows extensionless relative imports and `package.json` `exports`. For a plain Playwright project either works because Playwright's loader resolves the files; many teams use `bundler` with `module: esnext` or `preserve` for convenience.

#### Q9. Why is `skipLibCheck: true` commonly used?
It skips type-checking `.d.ts` files of dependencies. It speeds up `tsc` and avoids errors in third-party typings that you cannot fix. Your own code is still fully checked.

#### Q10. What does `resolveJsonModule` enable?
`import users from './users.json'`, with the JSON's shape inferred as a type (`{ admin: { email: string; ... } }`). Without it, the import is an error.

### Advanced

#### Q11. What changed in TypeScript 7 that can break an older Playwright project's tsconfig?
TS 7 removed options deprecated in 6.0: `baseUrl`, `moduleResolution: node/node10/classic`, `target: ES5`, `module: amd/umd/system`, `outFile`, `downlevelIteration`, `esModuleInterop: false`. Defaults changed: `strict` is `true`, `types` is `[]`, `target` is the latest ES version. The typical fixes: delete `baseUrl` and make `paths` entries relative (`./src/*`), switch to `nodenext` or `bundler`, add `"types": ["node"]`.

#### Q12. Why does TypeScript 7 default `types` to an empty array?
Loading every package in `node_modules/@types` automatically was slow and caused global type conflicts (for example two test frameworks both declaring a global `expect`). An explicit list is faster and predictable. For Playwright you need at least `"node"`.

#### Q13. How do `paths` aliases work at runtime in Playwright?
TypeScript's `paths` only affects type resolution; `tsc` does not rewrite imports. Playwright's loader reads the same `paths` from tsconfig and resolves the aliases when it loads test files, so `import { LoginPage } from '@pages/LoginPage'` works in tests. Outside Playwright (for example a Node script) you need a bundler or Node's `imports` field (`#pages/*`) instead.

#### Q14. What is `erasableSyntaxOnly` and why might a test team enable it?
It forbids TypeScript-only syntax that generates runtime code (`enum`, value `namespace`, parameter properties). Code that passes it can run under Node's built-in type stripping (`node file.ts`) and any "strip-only" transpiler. Teams that run utility scripts with plain Node enable it.

### Scenario-based

#### Q15. A teammate's PR passes all Playwright tests but `tsc` shows 12 errors. Should it be merged?
No. Passing tests prove only the executed paths work today. Type errors usually mean a wrong assumption (a value that can be `null`, a renamed property) that will fail later or in a different test selection. Add `tsc --noEmit` as a required CI check so such PRs cannot merge.

#### Q16. After upgrading TypeScript, CI fails with "Cannot find name 'process'". Fix?
The project moved to TypeScript 7 where `types` defaults to `[]`. Add `"types": ["node"]` to `compilerOptions` (and keep `@types/node` installed).

#### Q17. Imports like `@pages/LoginPage` work in tests but `tsc` says it cannot find the module. Why?
The tsconfig that `tsc` uses does not define `paths`, or it still relies on `baseUrl` (removed in TS 7), or the test folder is not in `include`. Define `paths` with relative entries in the same tsconfig and make sure `tsc -p` points to it.

### Tricky

#### Q18. If types are erased, how can TypeScript prevent a runtime error?
It prevents you from **writing** code that would cause it (for example calling `.toUpperCase()` on a possibly `null` value). It cannot validate data that enters at runtime (API responses, JSON files, environment variables); that still needs runtime checks.

#### Q19. Is a `.ts` test with `// @ts-ignore` above an error still run by Playwright?
Yes, and it would run even without the comment. `@ts-ignore` only silences the checker. Prefer `// @ts-expect-error` (which fails if there is no error any more) and explain why.

### Frequently Asked

#### Q20. Do I need to compile TypeScript before running Playwright tests?
No. `npx playwright test` runs `.ts` files directly. Compile (type-check) separately with `tsc --noEmit` for safety.

#### Q21. Which tsconfig options do you always set in a test project?
`strict`, `noUncheckedIndexedAccess`, `noEmit`, `types: ["node"]`, `resolveJsonModule`, `skipLibCheck`, `paths` for aliases, and an `include` that covers tests, framework code and `playwright.config.ts`.

> [!FOLLOWUP]
> "How do you stop people from merging type errors?" — CI step `tsc --noEmit` marked as a required status check, a pre-commit hook, and ESLint with `typescript-eslint` type-aware rules (`no-floating-promises`, `no-misused-promises`).
