# Resume Notes (paused 2026-12-30)

Paused at the user's request. To resume, ask Claude: "continue the pending interview PDF task".

## How the work is done now
- Docs only: no package installs, config files or sample projects. One guide at a time, written in the main session.
- Build one guide: run `python build_pdf.py NN` inside `_build` (uses Edge + markdown-it-py + pygments + pypdfium2, already installed).
- The old Node pipeline (`build.mjs`) is unusable (its node_modules were removed). Don't reinstall it.
- TypeScript snippets are type-checked read-only against `framework-sample/node_modules` (TypeScript 7.1.2 + @playwright/test). JS snippets are checked with `node`.

## Status
| Guide | Status |
|---|---|
| 01 Playwright Complete | DONE: 107 pages (11 parts) |
| 03 JavaScript | DONE: 124 pages (9 parts) |
| 05 Manual Testing | DONE: 87 pages (9 parts) |
| 04 TypeScript | IN PROGRESS: parts 01–03 written and type-checked (setup, types/narrowing, functions/generics/classes). Next: `04_advanced_types.md` (utility types, keyof/typeof/indexed access, mapped, conditional and template-literal types, `satisfies`, modules, `.d.ts`/augmentation, typing Playwright fixtures, common errors table, question bank). Then build and mark done. |
| 07 SQL | 2 parts (~49K) |
| 09 Advanced Concepts | 2 parts (~38K) |
| 10 Scenarios | 1 part (~11K); needs 100+ scenarios |
| 02, 06, 08, 11, 12 | not started (02 = docs only) |

At the end: write README.md (learning sequence + PDF list with page counts), finalise TOPIC_CHECKLIST.md, delete this file.
