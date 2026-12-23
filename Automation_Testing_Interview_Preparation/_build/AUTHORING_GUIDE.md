# Authoring Guide (shared by all 12 guides)

Library root: `c:\Users\Smart User\Desktop\vikas\playwrigst\Automation_Testing_Interview_Preparation\`
Your Markdown goes in `_source/<DOC_ID>/` as numbered part files: `01_intro.md`, `02_locators.md`, ...
The build concatenates them in file-name order. Keep each part file under ~30,000 characters
(write many parts rather than one giant file).

Build your PDF:  `cd _build` then `node build.mjs <two-digit prefix>` (e.g. `node build.mjs 03`).
It prints page count, TOC entries, unresolved TOC entries and any Mermaid diagram errors. Fix all errors.

## Reader
A tester with ~3 years of experience preparing for Automation QA / SDET interviews (Playwright + TypeScript).
Simple, clear English. Explain WHY, WHEN, HOW and WHERE — never just a definition. Difficulty rises gradually.
Use realistic examples from real web apps (e-commerce cart, banking login, HR portal, booking site...).

## Markdown conventions (the build depends on these)
- `#` = chapter (starts a new page), `##` = section, `###` = subsection, `####` = minor heading.
  Do NOT number headings yourself: the build numbers `#`/`##`/`###` automatically and builds the TOC from `#` and `##`.
  Keep heading text short (under ~70 chars) and do not put links in headings.
- Do NOT write a table of contents or a title page — the build generates both.
- Code fences must have a language: `ts`, `js`, `json`, `bash`, `powershell`, `yaml`, `sql`, `groovy`, `dockerfile`, `ini`, `text`, `http`.
- Diagrams: ```` ```mermaid ```` fences (flowchart, sequenceDiagram, classDiagram, stateDiagram-v2, erDiagram, gitGraph).
  Keep diagrams simple; quote labels that contain special characters: `A["page.goto()"]`. Avoid `;`, `{}`, `<>` inside unquoted labels.
- Tables: GitHub pipe tables. Use them for every comparison.
- Callout boxes: a blockquote whose first text is a marker:
  - `> [!INTERVIEW] ...` key point to say in the interview
  - `> [!TIP] ...`   `> [!NOTE] ...`   `> [!WARNING] ...` (common mistakes)
  - `> [!OUTDATED] ...` outdated practice vs recommended modern approach
  - `> [!OUTPUT] ...` expected output of a program (put the output in the same blockquote, e.g. as inline code or lines)
  - `> [!FOLLOWUP] ...` likely follow-up questions
- Question format inside question banks:
  `### Q12. How does auto-waiting work?` (or `####` when nested) followed by the answer. Number questions per chapter.

## Every topic chapter should contain
1. Concept explanation (what / why / when / where / how), with diagrams where helpful.
2. Runnable code with explanation and expected output.
3. A question bank: Beginner, Intermediate, Advanced, Scenario-based, Tricky, Frequently asked, Follow-ups — with real answers,
   not just questions. Number and answer every question.

## Accuracy rules (very important)
- Target Playwright 1.66 (installed in `_build/node_modules`). Never invent APIs. When unsure, grep the real type definitions:
  - `_build/node_modules/playwright-core/types/types.d.ts` (Page, Locator, BrowserContext, APIRequestContext...)
  - `_build/node_modules/playwright/types/test.d.ts` (test, expect, fixtures, config, reporters)
- Prefer modern APIs: locators (`getByRole` etc.), web-first assertions (`await expect(locator).toBeVisible()`),
  `storageState`, project dependencies for setup, `test.step`, `expect.soft`, `expect.poll`, `toPass`.
  Mark outdated ones with `> [!OUTDATED]`: `page.$`, `page.$$`, `ElementHandle`, `page.waitForTimeout` as a wait strategy,
  `page.waitForNavigation`, `page.type` (use `fill` / `pressSequentially`), `waitForSelector` instead of assertions, Page Factory, etc.
- All TypeScript must compile in strict mode. All JavaScript must run on Node 24.

## Validating code (do it — the user asked for validated, runnable code)
Use your own folder `_build/validate/<DOC_ID>/` (create it) containing a `tsconfig.json`:
`{ "extends": "../tsconfig.base.json", "include": ["**/*.ts"] }`
- Type-check TS:  `cd _build` then `npx tsc -p validate/<DOC_ID>/tsconfig.json`
- Run Playwright tests: `cd _build` then `npx playwright test validate/<DOC_ID> --reporter=line`
  (Chromium is installed. Prefer self-contained tests using `page.setContent(...)` or `page.route(...)` fulfilling fake responses,
  so they do not depend on internet sites. Examples in the guide may use realistic URLs; your validation copy can swap in setContent.)
- Run JS: `node file.js`. SQL: validate with Python's built-in `sqlite3` where the dialect allows, and note MySQL/PostgreSQL differences.
- Available packages in `_build/node_modules`: @playwright/test, typescript, @types/node, ajv, ajv-formats, dotenv, zod.
Validation files are scratch; only the Markdown is the deliverable.

## Shell
Windows. Use the Bash tool (Git Bash) or PowerShell. Paths contain a space ("Smart User") — always quote them.
