# Modern Practices

## Testing dynamic applications (SPAs, micro-frontends, real-time UIs)

| Challenge | Approach |
|---|---|
| Content renders after API calls; DOM re-renders constantly | Locators re-resolve on each use; web-first assertions; wait for specific responses |
| Generated class names and IDs (CSS-in-JS, frameworks) | Role, label and test-id locators; ask developers for `data-testid` on key elements |
| Infinite scroll, virtualised lists | Scroll the container and assert the counts; verify the data through the API where possible |
| Real-time updates (websockets, polling) | `routeWebSocket` or API mocking; `expect.poll` for eventual states |
| Micro-frontends loaded from several origins | Contract tests per micro-frontend; a few E2E journeys across them; block or mock the optional ones |
| Feature flags | Set flags per test via API or cookie; tag tests by flag; test both states of risky flags |
| A/B experiments | Force the variant (query param, cookie, header) so tests are deterministic |

## Contract testing

End-to-end tests discover that service A and service B disagree on an API **late** and **expensively**. Contract tests check the agreement directly.

```mermaid
flowchart TB
  C["Consumer tests (e.g. web app) record expectations as a contract"] --> B["Contract broker (shared store)"]
  B --> P["Provider verification: the API replays the contract against itself in its own CI"]
  P --> R{"Contract satisfied?"}
  R -- yes --> D["Safe to deploy (can-i-deploy check)"]
  R -- no --> F["Provider build fails before release"]
```

| | Consumer-driven contracts (e.g. Pact) | Schema-based (OpenAPI validation) |
|---|---|---|
| Defined by | Consumers' real usage | The provider's specification |
| Catches | Breaking changes for actual consumers | Responses that don't match the spec |
| Effort | Higher (a broker and workflow across teams) | Lower (validate responses against the spec in API tests) |

> [!INTERVIEW] "Contract tests don't replace API functional tests. They answer one question — will this provider change break that consumer? — in seconds, in the provider's own pipeline, without deploying both services together."

## Shift-left and shift-right

| Shift-left (earlier) | Shift-right (production) |
|---|---|
| Testers join refinement: acceptance criteria, testability, test data | Synthetic monitoring: Playwright journeys running against production on a schedule |
| Static analysis, type checks, unit and component tests in PRs | Feature flags and canary releases with monitoring |
| API tests written in parallel with development (from the OpenAPI spec) | Observability: logs, metrics, traces, real-user monitoring |
| Contract tests | A/B tests, chaos experiments in controlled environments |
| Ephemeral preview environments per PR | Fast rollback and post-release smoke tests |

## AI in test automation (as of 2026)

| Use | Reality check |
|---|---|
| Generating test code and page objects from descriptions or recordings | Speeds up drafting; the output must be reviewed for weak locators, missing assertions and fabricated APIs |
| Generating test data and edge-case ideas | Useful for brainstorming; still needs domain validation |
| Self-healing locators | Can hide real UI regressions; prefer stable, accessible locators |
| Failure triage (clustering failures, summarising traces) | Saves time on large suites; still verify the root cause |
| Agents driving the browser through MCP and Playwright tools | Good for exploratory checks and authoring help; deterministic tests still need explicit assertions |
| Visual AI comparison | Reduces pixel-noise false positives; baselines still need human review |

> [!TIP] In interviews, show balanced judgement: "AI tools help me write and triage tests faster, but every generated test goes through the same review as hand-written code — correct assertions, stable locators, no hard-coded waits. Determinism and clear failure reasons matter more than how fast a test was written."

# Metrics, Anti-patterns and Checklists

## Automation metrics that matter

| Metric | Formula / source | Healthy signal |
|---|---|---|
| Pass rate (first attempt) | Passed on first try ÷ executed | Stable and high; drops point at product bugs or flakiness |
| Flaky rate | Flaky results ÷ executed | Under 1–2%, trending down |
| Suite duration | Wall-clock time per tier | PR tier within its budget (e.g. under 10 min) |
| Mean time to diagnose a failure | From failure to known cause | Falls as traces, steps and logs improve |
| Defects found by automation | Bugs caught before release by tests | Steady; check which layer caught them |
| Escaped defects | Production bugs in areas that have automation | Low; each one should lead to a new or better test |
| Automation coverage of critical journeys | Automated ÷ total critical journeys | Close to 100% for smoke-level journeys |
| Maintenance effort | Hours per sprint spent fixing tests | Low, and not growing faster than the suite |

> [!WARNING] Don't measure success by "number of test cases automated". It rewards many shallow, redundant tests. Pair counts with flaky rate, duration and escaped defects.

## Common anti-patterns

| Anti-pattern | Why it hurts | Better |
|---|---|---|
| Fixed sleeps everywhere | Slow and still flaky | Web-first assertions, wait for events |
| Testing everything through the UI | Slow, brittle | Push logic checks down to API and unit levels |
| One giant test doing 30 things | One failure hides all later checks; hard to debug | Focused tests with API setup; `test.step` for structure |
| Tests depending on each other | Order-sensitive, can't parallelise | Independent tests with their own data |
| Hard-coded data and URLs | Breaks across environments | Config, env variables, factories |
| Assertions hidden inside every page method | Tests read like they check nothing; hard to reuse actions | Assertions in tests; small explicit `expect*` helpers |
| Catch-all `try/catch` that swallows errors | False greens | Let failures fail; add context and re-throw |
| `force: true` / XPath by position | Hides real usability bugs; brittle | Fix overlays; user-facing locators |
| Copy-pasted locators and flows | Every UI change requires many edits | Page/component objects, fixtures |
| Ignoring failing tests ("known red") | Real failures get lost | Fix, quarantine with an owner, or delete |
| Automating unstable features too early | Constant rework | Automate once the UI and requirements stabilise; test the API first |

## "Explain your framework": a structure that works

1. **Context**: application type, team size, what the suite covers (UI + API), and its size.
2. **Stack**: Playwright + TypeScript, test runner features used, reporting, CI.
3. **Architecture**: layers — tests → fixtures → page/component objects → API clients → utilities and data → config.
4. **Key design decisions**: auth reuse via a setup project, test data via API factories, environment configs, tagging strategy.
5. **Quality practices**: lint and type checks, review checklist, flaky-test process, traces on retry.
6. **Execution**: PR smoke vs nightly regression, sharding, run time, and how results are shared.
7. **Results**: concrete numbers (run time reduced, flaky rate, bugs caught) and what you'd improve next.

## Framework review checklist

- [ ] Tests are independent, parallel-safe and create their own data.
- [ ] Locators are user-facing or test-id based; no positional XPath.
- [ ] No fixed sleeps, `force: true` or `networkidle` without a justification.
- [ ] Fixtures handle setup and teardown; hooks are minimal.
- [ ] Config is per environment, and secrets come from the environment or a vault.
- [ ] Tags for smoke and regression; PR and nightly tiers are defined.
- [ ] Traces, screenshots and videos on failure or retry; reports published from CI.
- [ ] A flaky-test process exists: tracking, quarantine, ownership.
- [ ] Type checking and linting run in CI as required checks.
- [ ] A README explains how to run, debug and add tests.

## Question Bank: Modern Practices and Metrics

### Beginner

### Q1. What is shift-left testing?
Moving testing activities earlier: reviewing requirements, writing tests alongside development, and running static, unit, API and contract checks in PRs, so defects are found when they're cheapest to fix.

### Q2. Which automation metrics do you report?
First-attempt pass rate, flaky rate, suite duration per tier, defects caught by automation versus escaped defects, and critical-journey coverage. Plus the trend over time, not just a snapshot.

### Intermediate

### Q3. What is contract testing, and how is it different from API testing?
Contract testing verifies that a provider still satisfies what its consumers expect (the request/response shapes they rely on). API testing verifies the provider's functional behaviour: rules, errors, data. They complement each other.

### Q4. How do you test a feature behind a feature flag?
Control the flag per test (via an API, cookie or config), test both states of risky flags, tag the tests by flag, and remove the flag tests when the flag is retired.

### Advanced

### Q5. What's your opinion on self-healing locators?
They reduce maintenance when the DOM changes, but they can silently pass when the UI really changed in a way users notice (e.g. a button relabelled or moved). I prefer stable, accessible locators and visible failures. If a team uses self-healing, the healed locators should be reported and reviewed.

### Q6. How do you test in production safely?
Read-only synthetic journeys with dedicated test accounts, flagged or hidden test data, no destructive actions, rate limits respected, and monitoring and alerting on failures. It's combined with canary releases and quick rollback.

### Scenario

### Q7. Management asks for "100% automation". How do you respond?
Explain that the goal is confidence and speed, not a percentage. Some testing (exploratory, usability, one-off checks, rapidly changing features) isn't worth automating. Propose targets instead: all critical journeys automated at the right level, PR feedback under 10 minutes, flaky rate under 2%, escaped defects trending down.

### Q8. You join a team with 800 UI tests, 40% failing, and no one trusts them. Where do you start?
- Triage: delete obsolete tests, quarantine flaky ones, fix the top failure categories.
- Re-establish a reliable smoke suite first.
- Move logic-heavy checks to the API level.
- Add traces and a flaky process.
- Report progress weekly.

Trust comes back when the core pipeline is consistently green and its failures are real.

### Tricky

### Q9. Is a high pass rate always good?
No. It can come from weak assertions, skipped tests, or tests that don't cover the risky areas. Look at escaped defects and mutation or coverage data before concluding that quality is high.

> [!FOLLOWUP]
> - "What's synthetic monitoring?" Scheduled scripted journeys (often Playwright) against production, alerting when a critical path breaks.
> - "What's a canary release?" Releasing to a small percentage of users first and watching the metrics before rolling out fully.
> - "How would you introduce contract testing to a team?" Start with one high-traffic consumer–provider pair, show a caught breaking change, then expand.
