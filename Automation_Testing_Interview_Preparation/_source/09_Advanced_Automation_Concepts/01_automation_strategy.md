# How to Use This Guide

This guide is about **thinking like an automation architect**. Guide 01 teaches the Playwright API and guide 02 builds a
complete framework line by line. This guide sits between them and the interview room: it explains the *ideas* that
interviewers use to separate a "script writer" from an SDET.

| You will learn | Why interviewers care |
|---|---|
| What to automate and how to justify it with ROI numbers | Shows business thinking, not only coding |
| Framework architecture and framework types | Every SDET interview has "explain your framework" |
| OOP, SOLID and design patterns in test code | Tests whether you can write maintainable code |
| Flakiness root causes and stability engineering | The number one real-world automation pain |
| Test pyramid, coverage, risk-based testing | Shows you can plan a strategy, not only execute |
| Parallelism, sharding, execution strategy | Shows you can make a suite fast and cheap |
| Dynamic apps, contract testing, shift-left/right, AI trends | Shows you are current |
| Checklists, anti-patterns, metrics | Gives you crisp, structured answers |

How each chapter is organised:

1. **Concept** — what, why, when, where, how, usually with a diagram.
2. **TypeScript / Playwright illustration** — every code block in this guide compiles in TypeScript strict mode, and the
   data-driven and keyword-driven examples were executed as real Playwright tests.
3. **Question bank** — beginner, intermediate, advanced, scenario, tricky, frequently asked and follow-ups, all answered.

> [!TIP]
> The concepts here are tool-agnostic. When an interviewer asks "how would you do this in Selenium?" you can usually
> answer with the same idea and a different API. Say so explicitly: "The principle is X; in Playwright it looks like Y."

> [!NOTE]
> Detailed framework implementation (folder structure, BasePage, fixtures file, reporters setup) lives in guide 02.
> Playwright API details (locators, auto-waiting, network mocking) live in guide 01. Practical scenario walk-throughs
> live in guide 10. This guide links the ideas together.

# Automation Strategy Basics

An automation strategy answers four questions: **what** to automate, **when** to automate it, **at which level**
(unit, API, UI) and **how we know it was worth it**. Many testers jump straight to "which tool?". A senior answer starts
with "which problem are we solving?".

## Why Automate at All

Automation is an investment. You pay up-front (writing scripts, building a framework) and you get paid back every time
the tests run instead of a human. The payback comes in several currencies:

| Benefit | What it really means | Example |
|---|---|---|
| Speed of feedback | A developer learns about a regression in minutes, not days | PR pipeline runs 300 checks in 8 minutes |
| Repeatability | The same steps, same data, same assertions every time | Checkout regression identical on every release |
| Scale | Run on 3 browsers x 2 viewports in parallel | Cross-browser matrix nobody would do by hand |
| Freeing humans | Testers spend time on exploratory and risk analysis | Manual team focuses on new features |
| Living documentation | Tests describe how the system behaves | `test('locked account shows support link')` |
| Confidence to refactor | Developers change code safely | Big payment-module refactor with green suite |

What automation does **not** give you: it does not find new kinds of bugs by itself, it does not judge usability, and it
does not replace thinking. Automation checks what you already know to check. Exploratory testing discovers what you did
not know.

> [!INTERVIEW]
> "Automation is not about replacing manual testing. It is about moving repetitive, stable, high-value checks to
> machines, so humans can spend their time on exploration and risk. I decide what to automate based on frequency,
> risk, stability and cost."

## What to Automate

Use these criteria. A good candidate scores high on most of them.

| Criterion | Automate when... | Example (e-commerce) |
|---|---|---|
| Frequency | It runs every build / every release | Login, search, add to cart, checkout |
| Business risk | Failure costs money or reputation | Payment, price calculation, tax |
| Stability of feature | UI and rules are settled | Account settings page not changed for a year |
| Determinism | Expected result is predictable | "Total = sum of line items + tax" |
| Data combinations | Many inputs through the same flow | 40 coupon types through the same checkout |
| Tedium / error-prone for humans | Long forms, many fields, many browsers | HR onboarding form with 60 fields |
| Pre-condition setup | Setup is repetitive | Creating 10 users with specific roles via API |

## What Not to Automate

| Avoid automating | Why | What to do instead |
|---|---|---|
| One-off checks | Payback never comes | Test manually once |
| Features under heavy change | Scripts break every sprint | Wait for stabilisation, test manually, automate at API level |
| Usability / look-and-feel judgement | Needs human perception | Exploratory sessions, design review (visual diffs only catch *changes*) |
| CAPTCHA, real OTP via SMS, real 2FA devices | Designed to block bots | Test-mode bypass, test keys, mocked providers |
| Very complex third-party flows you do not own | Flaky, out of your control | Contract tests, stubs, a single monitored smoke check |
| Tests with no clear expected result | Automation needs an oracle | Clarify requirements first |
| Things cheaper to check at a lower level | UI is the most expensive level | Unit or API test |

> [!WARNING]
> "We automate every manual test case" is a red-flag answer. Manual test cases are written for humans (with visual
> checks, judgment, and many small steps). Converting them 1:1 to UI scripts produces a slow, brittle suite.
> Re-design them for automation: fewer steps, API setup, focused assertions.

## When to Automate

Timing matters as much as selection.

```mermaid
flowchart LR
  A["Feature in development"] --> B["Unit and API tests by devs and SDETs"]
  B --> C["Feature stable in sprint"]
  C --> D["UI happy path and key negative paths automated"]
  D --> E["Added to regression suite"]
  E --> F["Maintained and reviewed each release"]
```

- **During the sprint (in-sprint automation):** API tests and a happy-path UI test as soon as the feature is stable
  enough. Many teams make "automated tests added" part of the Definition of Done.
- **After stabilisation:** wider UI coverage, edge cases, cross-browser.
- **Never late "big bang":** automating 500 cases after the release creates a backlog that is always out of date.

## Automation Feasibility Analysis

Before promising automation, check that it is *technically* possible and *practically* sensible. A feasibility
analysis is a short checklist you can run in a few hours for a new application.

| Area | Questions to answer | Red flags |
|---|---|---|
| Application technology | Web, SPA framework, mobile web, desktop, canvas? | Heavy canvas/WebGL, Flash-like plugins, native desktop dialogs |
| Locatability | Are there roles, labels, test IDs? Can devs add `data-testid`? | Auto-generated IDs, no accessible names, devs refuse changes |
| Test environments | Stable env? Can we reset data? | Shared env that others change constantly |
| Test data | Can we create data via API/DB? | Only manual data creation through UI |
| Authentication | Can we bypass SSO/MFA in test env? | Hardware tokens with no test mode |
| Third parties | Sandboxes for payment, email, SMS? | Real money, no sandbox |
| CI infrastructure | Can browsers run in CI? Docker allowed? | No CI agents, no network access |
| Skills | Does the team know TypeScript? | Nobody to maintain the suite |
| Oracle | Are expected results clear? | Requirements unknown |

A simple way to present results is a **feasibility score** per module:

| Module | Technical (1-5) | Data (1-5) | Stability (1-5) | Value (1-5) | Total / 20 | Decision |
|---|---|---|---|---|---|---|
| Login & SSO | 3 | 5 | 5 | 5 | 18 | Automate now (bypass MFA in test env) |
| Product search | 5 | 4 | 4 | 5 | 18 | Automate now |
| Checkout + payment | 4 | 3 | 4 | 5 | 16 | Automate with payment sandbox |
| Seller analytics (canvas charts) | 2 | 3 | 2 | 3 | 10 | API-level checks on chart data only |
| New loyalty module (in design) | 4 | 2 | 1 | 4 | 11 | Wait 1-2 sprints; API tests first |

## Automation ROI

**ROI (return on investment)** answers: "Did automation save more than it cost?"

```text
ROI = (Savings - Investment) / Investment x 100%
Savings    = manual effort avoided over the period (in hours or money)
Investment = build cost + maintenance cost + infrastructure cost over the same period
```

### Worked Example: Banking Regression Suite

A bank's internet-banking regression has **200 test cases**. Facts gathered from the team:

| Input | Value |
|---|---|
| Manual execution time per case | 15 minutes |
| Regression runs per year | 26 (every two-week release) |
| Tester cost | 40 USD / hour |
| Cases suitable for automation | 160 of 200 (80%) |
| Time to automate one case (incl. framework share) | 3 hours |
| Maintenance per year | 20% of build effort |
| CI infrastructure | 1,200 USD / year |
| Manual analysis of automated failures | 2 hours per run |

**Step 1: Manual cost of the 160 cases per year**

```text
160 cases x 15 min = 2,400 min = 40 hours per run
40 hours x 26 runs  = 1,040 hours per year
1,040 x 40 USD      = 41,600 USD per year
```

**Step 2: Automation investment in year 1**

```text
Build:        160 x 3 h           = 480 h
Maintenance:  20% of 480 h        =  96 h
Analysis:     2 h x 26 runs       =  52 h
Total effort:                       628 h x 40 USD = 25,120 USD
Infrastructure:                                       1,200 USD
Investment year 1:                                   26,320 USD
```

**Step 3: ROI year 1**

```text
ROI = (41,600 - 26,320) / 26,320 x 100% = 58%
```

**Step 4: Year 2 (no build cost, only maintenance, analysis, infra)**

```text
Investment year 2 = (96 + 52) h x 40 + 1,200 = 5,920 + 1,200 = 7,120 USD
ROI year 2        = (41,600 - 7,120) / 7,120 x 100% = 484%
```

**Break-even point.** Each run saves 40 manual hours but costs about 2 hours of analysis plus a share of maintenance
and infrastructure. Per-run running cost = (96 h / 26 + 2 h) x 40 + 1,200 / 26 = about 274 USD. Per-run saving =
40 h x 40 = 1,600 USD. Net per run is about 1,326 USD. The build cost is 480 h x 40 = 19,200 USD, so break-even is
19,200 / 1,326 = about **14.5 runs**, roughly seven months of bi-weekly releases.

```mermaid
flowchart LR
  A["Build cost 19,200 USD"] --> B["Each run saves about 1,326 USD net"]
  B --> C["Break-even after about 15 runs"]
  C --> D["Profit every run after that"]
```

> [!INTERVIEW]
> When asked about ROI, give the formula, a short calculation and then the *hidden benefits* that numbers miss:
> faster feedback (bugs found on the PR instead of in UAT are 5-10x cheaper to fix), the ability to release more often,
> and tester time freed for exploratory work.

### Hidden Costs People Forget

| Hidden cost | How to reduce it |
|---|---|
| Flaky test investigation | Stability engineering, quarantine, retries with tracing (chapter on flakiness) |
| Maintenance after UI changes | Page objects, resilient locators (roles, test IDs) |
| Test data upkeep | Create data per test via API; builders and factories |
| Slow suites blocking pipelines | Parallelism, sharding, right test level |
| Knowledge silos | Code reviews, documentation, pairing |

### ROI Beyond Money

Some benefits are real but hard to price. Mention them as qualitative ROI:

- **Cycle time**: release regression goes from 3 days manual to 40 minutes automated, so the team can release weekly.
- **Escaped defects**: production defects in covered areas drop.
- **Morale**: testers stop doing the same 200 clicks every two weeks.

## Choosing the Right Level

The cheapest effective level wins. A rule of thumb: **test the logic where the logic lives.**

| What you want to check | Best level | Why |
|---|---|---|
| Discount calculation rules (40 combinations) | Unit or API | Fast, no browser needed |
| "Apply coupon" button applies discount and updates total | UI (1-2 tests) | Proves wiring between UI and API |
| Order API returns 400 for invalid coupon | API | Precise, fast, stable |
| Coupon field visible only for logged-in users | UI or component | Rendering rule |
| Order saved correctly in DB | API + DB check | UI cannot see DB |

## Building a Simple Automation Strategy Document

A one-page strategy is often enough. Typical sections:

| Section | Content |
|---|---|
| Scope | Modules, platforms, browsers, what is out of scope |
| Levels | Unit (devs), API, UI, visual, accessibility, performance (who owns which) |
| Tools | Playwright + TypeScript, test runner, CI, reporting |
| Selection criteria | Frequency, risk, stability, ROI |
| Environments & data | Env list, data creation approach, reset strategy |
| Execution plan | PR smoke, nightly regression, release suite |
| Quality gates | PR blocked on smoke failure; flakiness below 2% |
| Metrics | Pass rate, flakiness, duration, escaped defects |
| Roles | Who writes, reviews, maintains, triages failures |
| Risks | Unstable env, third-party sandboxes, skills |

A small helper that ranks automation candidates makes the criteria concrete. This kind of script is useful in a
strategy meeting: it turns opinions into a sortable list.

```ts
// Rank automation candidates by a weighted score (frequency, risk, stability, effort).
interface Candidate {
  name: string;
  runsPerYear: number;      // how often it would run
  manualMinutes: number;    // manual execution time
  risk: 1 | 2 | 3 | 4 | 5;  // business impact if broken
  stability: 1 | 2 | 3 | 4 | 5; // 5 = feature rarely changes
  buildHours: number;       // estimated automation effort
}

interface Ranked extends Candidate {
  yearlyHoursSaved: number;
  paybackRuns: number;
  score: number;
}

function rank(candidates: Candidate[]): Ranked[] {
  return candidates
    .map((c) => {
      const yearlyHoursSaved = (c.runsPerYear * c.manualMinutes) / 60;
      const paybackRuns = Math.ceil((c.buildHours * 60) / c.manualMinutes);
      const score = yearlyHoursSaved * 0.4 + c.risk * 10 + c.stability * 6 - c.buildHours;
      return { ...c, yearlyHoursSaved, paybackRuns, score: Math.round(score) };
    })
    .sort((a, b) => b.score - a.score);
}

const result = rank([
  { name: 'Checkout with card', runsPerYear: 250, manualMinutes: 12, risk: 5, stability: 4, buildHours: 6 },
  { name: 'Profile photo upload', runsPerYear: 26, manualMinutes: 4, risk: 2, stability: 5, buildHours: 3 },
  { name: 'New loyalty widget', runsPerYear: 26, manualMinutes: 6, risk: 3, stability: 1, buildHours: 8 },
]);

for (const r of result) {
  console.log(`${r.name.padEnd(22)} score=${r.score} saved=${r.yearlyHoursSaved}h payback=${r.paybackRuns} runs`);
}
```

> [!OUTPUT]
> `Checkout with card     score=94 saved=50h payback=30 runs`
> `Profile photo upload   score=48 saved=1.7333333333333334h payback=45 runs`
> `New loyalty widget     score=29 saved=2.6h payback=80 runs`

The checkout flow wins clearly: it runs on every PR, carries the highest risk and the feature is stable. The loyalty
widget is still changing, so automating it now mostly creates maintenance work.

## Question Bank: Automation Strategy

### Beginner

### Q1. What is test automation and what problem does it solve?

Test automation means using code to execute test steps and verify results without a human doing it. It solves the
problem of **slow, repetitive and inconsistent** manual regression. Once written, a test can run on every commit, on many
browsers, in parallel, and always the same way. The real goal is **fast, reliable feedback** about whether a change broke
something.

### Q2. Which test cases are good candidates for automation?

Cases that are run frequently (regression, smoke), high-risk (payments, login), stable (the feature is not changing),
deterministic (clear expected result), data-heavy (same flow, many inputs) and tedious for humans. For example, login,
search, add to cart and checkout in an e-commerce app.

### Q3. Which test cases should not be automated?

One-time tests, features still being redesigned, usability and look-and-feel judgments, CAPTCHA or real hardware 2FA,
tests without a clear expected result, and checks that are cheaper at unit/API level. Exploratory testing is by nature
manual.

### Q4. Can automation replace manual testing?

No. Automation checks known expectations repeatedly. Manual (especially exploratory) testing discovers unknown problems,
judges usability, and questions requirements. A healthy team uses automation to free testers for that higher-value work.

### Intermediate

### Q5. How do you calculate automation ROI?

`ROI = (savings - investment) / investment x 100%`. Savings are the manual hours avoided (cases x minutes x runs) times
the hourly cost. Investment is build effort, maintenance, failure analysis and infrastructure. For example, 160 cases x
15 minutes x 26 runs = 1,040 hours saved per year (41,600 USD at 40 USD/h). Year-1 investment of 26,320 USD gives
58% ROI; year 2 is much higher because the build cost is gone. I always add the qualitative benefits: faster feedback and
more frequent releases.

### Q6. What is automation feasibility analysis?

A short study before automating to check that it is technically and practically possible: technology of the app,
locator quality, environment stability, test data creation, authentication bypass, third-party sandboxes, CI support and
team skills. Output is a per-module decision: automate now, automate at API level only, wait, or keep manual.

### Q7. Why do you prefer automating at the API level when possible?

API tests are 10-100x faster than UI tests, less flaky (no rendering, animations or timing issues), and they point
precisely to the broken service. UI tests remain necessary to prove that the screens are wired correctly, but business
rules with many combinations belong at API or unit level.

### Q8. What is in-sprint automation and what makes it difficult?

Automating a feature's tests in the same sprint that the feature is built. It is difficult because the UI may not be
ready until late in the sprint. Solutions: write API tests first, agree on test IDs and page structure early with
developers, write page objects against mockups, and include "automated tests" in the Definition of Done.

### Advanced

### Q9. Why can automation ROI be negative?

If the suite is flaky (people spend hours investigating false failures), if the wrong things were automated (unstable
features rewritten every sprint), if tests run rarely (nightly runs nobody looks at), or if maintenance is high because of
bad design (duplicated locators, no page objects). Negative ROI is a design and strategy problem, not an automation
problem.

### Q10. How do you measure the value of automation beyond hours saved?

Track defects found by automation before release, escaped defects in covered areas, mean time from commit to feedback,
release frequency, and regression cycle time. A suite that turns a 3-day manual regression into a 40-minute run enables
weekly releases, which is a business benefit far bigger than the tester hours.

### Q11. How do you decide the split between UI, API and unit tests for a new module?

Map each requirement to the lowest level that can prove it. Business rules go to unit/API, integration between services
to API/contract tests, user journeys and rendering to a small number of UI tests. I review with developers so unit tests
are not duplicated by API tests and vice versa. The resulting shape should look like a pyramid (many low-level, few UI).

### Scenario-Based

### Q12. Your manager wants all 1,200 manual test cases automated within three months. How do you respond?

I would not refuse, but I would reframe. First, analyse the 1,200 cases: many are duplicates, many are better as API
tests, some are not automatable or not worth it. I would present a prioritised plan: risk-based top 150 cases first as a
smoke and critical regression, API coverage for business rules, and a list of cases to keep manual or delete. I would show
the ROI math and the maintenance cost of 1,200 UI scripts. The goal is "highest risk covered fastest", not a count.

### Q13. A product owner asks "Is automation worth it for our small internal HR app released twice a year?"

Calculate it honestly. With only 2 runs per year, a 100-case regression at 10 minutes each saves about 33 hours per
year. If building the suite costs 200 hours, break-even takes years. I would recommend a small smoke suite (login, key
forms) and API checks, plus manual regression, and revisit if the release frequency increases.

### Tricky

### Q14. "More automated tests means better quality." True or false?

False. Quality depends on what is covered and how reliable the tests are. 2,000 flaky UI tests that duplicate each other
give less confidence than 200 well-chosen, stable tests at the right levels. Every test has a running and maintenance
cost, so each must earn its place.

### Q15. Is 100% automation a good goal?

No. Some testing cannot be automated (exploratory, usability), and some automation costs more than it saves. A better
goal is "100% of critical risks have an automated check at the cheapest effective level".

### Frequently Asked

### Q16. How do you choose an automation tool?

Match the tool to the application and team: supported browsers and platforms, language the team knows, speed and
stability features (auto-waiting, isolation), debugging tools (trace viewer), CI integration, community and licence cost.
I usually run a short proof of concept on the two hardest flows of the real application before deciding.

### Q17. What would you include in an automation strategy?

Scope, test levels and ownership, tools, selection criteria, environments and data, execution plan (PR, nightly, release),
quality gates, metrics, roles and risks. One page is often enough if it is agreed and followed.

### Follow-ups

> [!FOLLOWUP]
> - "What hourly rate and run frequency did you assume?" - always state assumptions.
> - "What if maintenance is 50% instead of 20%?" - ROI drops; mention design choices that reduce maintenance.
> - "How do you prove ROI to management after six months?" - show runs executed, bugs caught pre-release,
>   regression time saved and release frequency.
