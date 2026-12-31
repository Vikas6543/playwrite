# Test Pyramid, Coverage and Risk

## The test pyramid and its alternatives

```mermaid
flowchart TB
  E["E2E / UI tests: few, slow, broad confidence"] --> I["Integration / API / contract tests: more, fast"]
  I --> U["Unit / component tests: many, fastest, precise"]
```

| Shape | Distribution | When it happens | Verdict |
|---|---|---|---|
| **Pyramid** | Many unit tests, fewer API tests, few UI tests | Developers and testers share ownership | The classic target |
| **Testing trophy** | Emphasis on integration tests, plus static checks (types, lint) at the base | Frontend-heavy apps (component + API integration) | A modern variation that's also healthy |
| **Ice-cream cone** | Mostly manual and UI tests, few unit tests | Automation done only by a separate QA team through the UI | Anti-pattern: slow, flaky, expensive |
| **Hourglass** | Many unit and many UI tests, few in the middle | No API-level testing culture | Missing the cheapest high-value layer |

| Layer | Speed | Stability | Pinpoints the failure | Confidence that users are fine |
|---|---|---|---|---|
| Unit | ms | Very high | Exactly | Low on its own |
| Component | ms–s | High | Well | Medium |
| API / integration | 10s of ms–s | High | Well | Medium–high |
| Contract | ms–s | High | Exactly (which consumer/provider broke) | Medium (interfaces only) |
| UI end-to-end | Seconds per test | Lower | Poorly (many possible causes) | High |

> [!INTERVIEW] "As an SDET I own mainly the API and UI layers, but I push checks down whenever possible. Forty discount-rule combinations become API tests in a loop, and the UI keeps two tests proving the wiring. Our UI suite stays around 10–15% of all automated tests, which keeps it fast and stable."

## Coverage: what it means and what it doesn't

| Coverage type | Measures | Tool / source |
|---|---|---|
| Code coverage (line, branch, function) | Which code ran during tests | Istanbul/nyc, c8, V8 coverage (Playwright exposes `page.coverage` in Chromium) |
| Requirement coverage | Which requirements or stories have tests | Traceability matrix, test-management tool |
| Risk coverage | Whether the highest risks have tests | Risk register mapped to tests |
| API coverage | Endpoints × methods × status codes tested | An OpenAPI spec compared with tests |
| UI flow coverage | Critical user journeys automated | A journey list or analytics of real usage |
| Browser/device coverage | Engines and viewports exercised | Projects in the config vs the traffic analytics |

> [!WARNING] 100% code coverage doesn't mean bug-free. Coverage shows what *ran*, not what was *checked*. A test without assertions still produces coverage. Use coverage to find **untested areas**, not as a quality score. Mutation testing (e.g. Stryker) measures whether the tests actually catch changes.

## Risk-based test selection

Risk = **likelihood of failure × impact of failure**.

| Feature | Likelihood (1–5) | Impact (1–5) | Risk | Automation depth |
|---|---|---|---|---|
| Payment / checkout | 3 | 5 | 15 | Full API coverage, UI happy and unhappy paths, every PR |
| Login / authentication | 2 | 5 | 10 | Smoke on every deploy |
| Search with filters | 4 | 3 | 12 | API combinations + a few UI tests |
| Profile photo upload | 3 | 2 | 6 | One UI test, nightly |
| Footer links | 1 | 1 | 1 | Link-check script or manual |

Likelihood rises with code complexity, change frequency, past defects, new technology and integrations. Impact rises with revenue, legal or compliance exposure, the number of users affected, and data loss.

# Execution Strategy

## Test tiers in the pipeline

```mermaid
flowchart TB
  C["Commit / PR"] --> L["Lint + type check + unit tests (minutes)"]
  L --> S["Smoke: critical UI + API tests (under 10 min)"]
  S --> M["Merge to main"]
  M --> R["Regression: full API + UI suite, sharded (under 30 min)"]
  R --> D["Deploy to staging"]
  D --> P["Post-deploy smoke on staging"]
  P --> N["Nightly: cross-browser, visual, accessibility, long-running"]
```

| Tier | Contents | When | Time budget |
|---|---|---|---|
| Static checks | `tsc --noEmit`, ESLint | Every commit | 1–2 min |
| Smoke (`@smoke`) | 20–50 critical-path tests | Every PR and every deployment | Under 10 min |
| Regression | All stable functional tests | On merge, or several times a day | Under 30 min with sharding |
| Extended | Cross-browser, mobile, visual, accessibility | Nightly | Hours are acceptable |
| Production checks | Read-only synthetic journeys | Continuously after release | Minutes |

## Selecting tests smartly

| Technique | How in Playwright |
|---|---|
| Tags | `--grep @smoke`, `--grep-invert @slow` |
| Changed files only | `--only-changed=origin/main` runs specs affected by changed files (import graph) |
| Re-run failures | `--last-failed` |
| Projects | `--project=chromium` on PRs, all projects nightly |
| Ownership | Folders per team, with CODEOWNERS deciding who reviews and fixes |

## Parallelism economics

| Lever | Effect | Watch out for |
|---|---|---|
| More workers per machine | Near-linear speed-up until CPU/RAM is saturated | The application under test may become the bottleneck |
| Sharding over machines | Scales horizontally | Uneven shards; report merging |
| API setup instead of UI setup | Often removes most of a test's setup time | Needs API knowledge and access |
| Reusing auth state | Removes repeated logins | Session expiry, tests that mutate the user |
| Mocking slow third parties | Big time savings | Mocks drifting from reality |
| Removing redundant UI tests | Less runtime and maintenance | Keep the coverage at a lower level |

> [!TIP] Measure before optimising. Playwright's HTML report shows durations, and the JSON reporter output lets you list the 20 slowest tests. Most suites have a small number of tests (and repeated setup) responsible for most of the runtime.

## Question Bank: Pyramid, Coverage and Execution

### Beginner

### Q1. What is the test pyramid?
A model that recommends many fast unit tests, fewer integration and API tests, and a small number of slow end-to-end UI tests. It optimises for speed, stability and cost.

### Q2. What is a smoke suite?
A small set of tests covering the critical paths (login, search, add to cart, checkout). It runs on every PR and deployment to answer "is the build basically working?".

### Intermediate

### Q3. What is the "ice-cream cone" anti-pattern?
Most testing done manually or through the UI, with few unit and API tests. It leads to slow feedback, flaky suites and expensive maintenance.

### Q4. Is 90% code coverage a good goal for UI tests?
Code coverage is mostly a unit-test metric. For UI tests, measure coverage of critical journeys and risks instead. Even for unit tests, coverage shows what ran, not what was verified.

### Q5. How do you decide which tests run on a PR and which nightly?
By risk and speed. Critical, fast, stable tests (smoke, plus tests for the changed area via `--only-changed`) run on PRs. Broad, slow or environment-heavy tests (cross-browser, visual, long flows) run nightly.

### Advanced

### Q6. How would you apply risk-based testing to a new release?
List the changed and impacted features, score likelihood (complexity, churn, defect history) × impact (revenue, users, compliance), then plan automation depth and manual exploratory effort by score. Re-score when new information appears, such as bugs found or scope changes.

### Q7. How do you make a 2-hour regression suite run in 20 minutes?
- Profile first.
- Then:
  - replace UI setup with API setup;
  - reuse auth state;
  - remove duplicate UI tests that are already covered at the API level;
  - enable `fullyParallel`;
  - tune the number of workers;
  - shard across machines;
  - mock slow third parties;
  - fix the slowest tests;
  - split into PR and nightly tiers.

### Scenario

### Q8. A product manager asks: "Why not automate everything through the UI, so it's like a real user?"
UI tests are the slowest, most brittle and hardest to debug. Business rules with many combinations are cheaper and more precise at the API level. Keep UI tests for the critical journeys and the wiring between layers. You get more confidence per minute of pipeline time with a balanced pyramid. Show numbers: runtime, flaky rate and maintenance cost per layer.

### Tricky

### Q9. Can more tests reduce quality?
Yes, indirectly. Redundant, slow or flaky tests delay feedback and train people to ignore failures. The goal is the most **confidence per minute**, not the most tests.

> [!FOLLOWUP]
> - "What's the testing trophy?" A model emphasising integration tests, with static analysis at the base, unit tests, and a small E2E top.
> - "How do you measure API coverage?" Compare the endpoints, methods and response codes in the OpenAPI spec with those exercised by tests.
