# How to Answer Scenario Questions

Scenario questions are the part of an Automation QA / SDET interview where most candidates with 2–4 years of experience either shine or fail. The interviewer is no longer asking *"What is a locator?"*. They are asking *"Your login test fails every third run in CI. What do you do?"*. There is no single correct sentence to memorise. The interviewer wants to watch **how you think**.

This guide contains **136 real-world scenarios**, grouped by theme. Every scenario follows the same structure so you can practise answering out loud:

| Block | What it gives you |
|-------|-------------------|
| Interview question | The full wording, as interviewers really ask it |
| What the interviewer expects | The signals they are listening for (the "scoring rubric") |
| Step-by-step approach | A numbered plan you can say in the interview |
| Practical code | Playwright + TypeScript code that compiles in strict mode (Playwright 1.66) |
| Follow-up questions | The next 2–4 questions they will ask, with short answers |
| Sample 60-second answer | (many scenarios) A ready-to-speak summary |
| Common wrong answers | (many scenarios) What makes the interviewer lose interest |

> [!NOTE]
> This guide focuses on *applying* knowledge to situations. The concepts themselves (fixtures, storageState, routing, sharding, POM, SOLID and so on) are explained in depth in the other guides of this library: 01 Playwright Complete Guide, 02 Advanced Framework, 06 API Testing, 08 CI/CD and 09 Advanced Automation Concepts. Here we assume you know the "what" and practise the "how would you handle it".

## Why interviewers love scenario questions

A scenario question tests four things at once:

1. **Real experience.** People who have really fought a flaky test talk about traces, network timing and test data. People who only read blogs say "add a wait".
2. **Problem-solving order.** Do you investigate before you fix? Do you find the root cause or hide the symptom?
3. **Breadth.** A good answer touches locators, waits, data, environment and CI — because real problems cross those boundaries.
4. **Communication.** Can you explain a technical decision to a developer, a manager and a junior tester?

> [!INTERVIEW]
> A useful mental model: the interviewer is imagining you on their team next Monday. Every answer should make them think "this person will fix problems without creating new ones, and will tell us what is going on".

## The two answer frameworks

You need two shapes of answer. Technical scenarios ("an element is visible but not clickable") use a **technical structure**. Behavioural-technical scenarios ("release is tomorrow and 30 tests fail") use **STAR**, enriched with technical detail.

### Technical structure: C-D-A-I-P

| Step | Meaning | Example phrase |
|------|---------|----------------|
| **C**larify | Ask one or two quick questions or state your assumptions | "Is it failing every time or intermittently? Only in CI?" |
| **D**iagnose | Explain how you find the root cause | "I would open the trace and look at the action log and the DOM snapshot at the failure moment." |
| **A**pproach | Give the correct fix and say *why* it is correct | "The overlay intercepts the click, so I wait for the overlay to be hidden instead of using force." |
| **I**mplement | Show or describe concrete code | "`await expect(page.locator('.overlay')).toBeHidden()` and then click." |
| **P**revent | Say how you stop it happening again | "I added an `addLocatorHandler` for the cookie banner and a lint rule against `waitForTimeout`." |

```mermaid
flowchart LR
  C["Clarify"] --> D["Diagnose root cause"]
  D --> A["Approach and why"]
  A --> I["Implement - code"]
  I --> P["Prevent recurrence"]
```

### STAR for behavioural-technical scenarios

| Letter | Meaning | Tip |
|--------|---------|-----|
| **S**ituation | Context in one or two sentences | Name the app type: "an HR portal with 900 UI tests" |
| **T**ask | What *you* were responsible for | Use "I", not "we", for your own actions |
| **A**ction | The concrete steps you took | This is where technical depth goes: traces, tags, sharding, API seeding |
| **R**esult | Measurable outcome | "Run time dropped from 95 to 22 minutes; flaky rate from 8% to under 1%" |

Add a fifth letter when you can: **L**earning — what you changed in the process afterwards. Interviewers love "and since then we always...".

## A worked example of both shapes

**Question:** "Your checkout test fails in CI around 20% of the time with `TimeoutError: locator.click`. Locally it always passes. What do you do?"

**Weak answer:** "I would increase the timeout and add `waitForTimeout(3000)` before the click. If it still fails I would add a retry."

Why it is weak: it treats the symptom, slows the suite and hides a possible bug. It also shows no investigation.

**Strong answer (C-D-A-I-P):**

1. *Clarify:* "Is it always the same step? Did it start after a specific commit?"
2. *Diagnose:* "I download the trace from the CI artifacts and open it with `npx playwright show-trace`. I check the action log: was the element hidden, disabled, covered by another element, or did the page navigate? I compare network timing with a local run, because CI machines are slower."
3. *Approach:* "Say the trace shows a loading overlay still covering the button because the cart API takes 4 seconds in CI. The correct fix is to wait for the real condition — the overlay disappearing or the cart response — not a fixed time."
4. *Implement:* "I would wait for the response and assert the overlay is hidden, then click. Playwright's auto-wait already retries the click while the element is covered, so often I only need to make sure the timeout budget is realistic for CI, or fix test data that made the API slow."
5. *Prevent:* "I enable `trace: 'on-first-retry'` in CI, track flaky tests in the report, and I would raise the slow API with the developers because a 4-second cart is also a user experience problem."

> [!TIP]
> End technical answers with a *prevention* sentence and behavioural answers with a *result* and a *learning*. Those last sentences are what separate a 3-year tester from a senior-sounding candidate.

## The ten habits of high-scoring answers

| # | Habit | Why it scores |
|---|-------|---------------|
| 1 | Investigate before fixing | Shows engineering discipline |
| 2 | Name the tool you would use (trace viewer, UI mode, codegen, HAR) | Proves hands-on experience |
| 3 | Prefer user-facing locators and web-first assertions | Shows modern Playwright knowledge |
| 4 | Never propose fixed sleeps or `force: true` as the first fix | Avoids the classic red flag |
| 5 | Mention test data and isolation | Most real failures are data problems |
| 6 | Mention CI differences (speed, headless, OS, secrets) | Shows you have run tests in pipelines |
| 7 | Separate "test bug" from "product bug" | Shows you understand your job is to find product bugs |
| 8 | Quantify ("from 8% to 1%", "45 to 12 minutes") | Makes the story believable |
| 9 | Talk about the team (dev, PO, manager) | SDET roles are collaborative |
| 10 | Admit trade-offs | "Mocking makes it fast but I keep one real end-to-end run" sounds senior |

## Red flags interviewers listen for

> [!WARNING]
> These phrases instantly lower your score unless you immediately explain the context:
> "I add `waitForTimeout`" · "I use `force: true`" · "I just rerun it" · "I use absolute XPath" · "I automate everything" ·
> "Tests depend on each other, so I run them in order" · "We share one test account" · "I comment out the failing test" ·
> "Flaky tests are normal, the retry handles it" · "Captcha can be solved with OCR".

## How to practise with this guide

1. Read only the **Interview question**. Close the page and answer out loud for 60–90 seconds using C-D-A-I-P or STAR.
2. Compare your answer with **What the interviewer expects**. Did you hit every signal?
3. Read the approach and code. Type the code yourself once — muscle memory helps in live-coding rounds.
4. Practise the **follow-ups**; real interviews go two or three levels deep.
5. Use the **Quick-Revision Index** at the end of this guide the night before the interview.

> [!INTERVIEW]
> When you do not know the exact answer, say how you would *find* it: "I have not used Mailosaur myself, but I would look for an API that exposes the test inbox, fetch the latest message for the generated address and extract the code with a regex." Interviewers reward a clear plan much more than a guessed API name.

## Code conventions used in this guide

- All code targets **Playwright 1.66** with `@playwright/test` and **TypeScript strict mode**. Every snippet was type-checked; the most important ones were executed as real tests against local fake pages.
- URLs such as `https://shop.example.com` are placeholders. Your config's `baseURL` normally supplies the host, so tests call `page.goto('/cart')`.
- Environment values are read from `process.env` (in a real framework through `dotenv` and a typed config module).
- Code is self-contained per snippet: each block contains the imports it needs, so you can paste it into a `.spec.ts` file.
- Some examples use a fake app built with `page.setContent()` so you can run them without any server. This is also a great interview tip: you can demonstrate Playwright skills in a live round without any internet access.

```ts
import { test, expect } from '@playwright/test';

// The smallest self-contained demo you can run in any interview:
test('self-contained demo with setContent', async ({ page }) => {
  await page.setContent(`
    <label>Email <input type="email" /></label>
    <button onclick="document.querySelector('p').textContent='Saved'">Save</button>
    <p></p>`);
  await page.getByLabel('Email').fill('qa@example.com');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('p')).toHaveText('Saved');
});
```

> [!OUTPUT]
> `1 passed (1.2s)`

## Scenario map

| Chapter | Scenarios | Typical interview round |
|---------|-----------|-------------------------|
| Locators & Dynamic UI | S1–S13 | Technical round 1, live coding |
| Waits, Timing & Flakiness | S14–S25 | Technical round 1 and 2 |
| Authentication & Sessions | S26–S37 | Technical round 2, framework discussion |
| Test Data & Environments | S38–S48 | Framework discussion |
| Parallel Execution & Suite Performance | S49–S57 | SDET / lead round |
| Browser Features | S58–S70 | Live coding |
| Network, API & Mocking | S71–S82 | Technical round 2 |
| Tables, Grids, Charts & Widgets | S83–S96 | Live coding |
| CI/CD & Debugging | S97–S106 | SDET / DevOps-minded round |
| Framework Design & Maintenance | S107–S117 | Architect / lead round |
| Cross-browser, Mobile, Visual & Accessibility | S118–S124 | Technical round 2 |
| Process, Collaboration & Behavioural | S125–S136 | Manager / HR-technical round |
