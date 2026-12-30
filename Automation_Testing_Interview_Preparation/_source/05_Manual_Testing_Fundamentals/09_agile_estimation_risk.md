# Agile, Scrum, Estimation and Risk

Most automation roles sit inside Scrum teams. Interviewers want to know how you work *day to day*: refining stories, estimating, reporting in standups, and deciding what to test and automate when time is short.

## The Agile Manifesto in testing terms

| We value… | over… | What it means for testers |
|-----------|-------|---------------------------|
| Individuals and interactions | processes and tools | Talk to the developer and the PO directly; don't just throw tickets over the wall |
| Working software | comprehensive documentation | Lightweight test scenarios and automated checks over 200-page test plans |
| Customer collaboration | contract negotiation | Clarify acceptance criteria with the PO early |
| Responding to change | following a plan | Re-prioritise tests when the scope changes mid-sprint |

**Agile testing principles:** testing is continuous (not a phase at the end), the whole team owns quality, there is fast feedback, and prevention is preferred over detection (shift-left).

## Scrum framework

```mermaid
flowchart LR
  PB["Product backlog"] --> SP["Sprint planning"]
  SP --> SB["Sprint backlog"]
  SB --> S["Sprint: 1–4 weeks, daily standup"]
  S --> INC["Potentially shippable increment"]
  INC --> SR["Sprint review"]
  SR --> RE["Retrospective"]
  RE --> SP
  BR["Backlog refinement"] -.-> PB
```

### Roles

| Role | Responsibility | Tester's interaction |
|------|----------------|----------------------|
| Product owner (PO) | Owns the backlog, priorities and acceptance | Clarify acceptance criteria, agree on bug priority, demo results |
| Scrum master | Facilitates the process, removes impediments | Raise blockers (environment down, test data missing) |
| Developers (cross-functional team, **including testers**) | Build and test the increment | Pair on testing, review unit tests, automate together |

> [!NOTE] The Scrum Guide has no separate "tester" role: testers are part of the *Developers*. In interviews, say "I'm part of the development team as the quality specialist".

### Events

| Event | Duration (2-week sprint) | Tester's contribution |
|-------|--------------------------|-----------------------|
| Backlog refinement | ~1–2 h per week | Ask "how will we test this?", find missing negative cases, help split stories, flag testability needs (test IDs, test APIs) |
| Sprint planning | ~2–4 h | Estimate testing effort in story points, plan automation tasks, identify test data and environment needs |
| Daily standup | 15 min | Progress, plan and blockers (see below) |
| Sprint review | ~1–2 h | Demo tested features, share the quality status |
| Retrospective | ~1–1.5 h | Raise process issues: late builds, flaky tests, unclear stories |

### Artifacts

- **Product backlog:** an ordered list of everything that may be built (epics, stories, bugs, technical tasks).
- **Sprint backlog:** the stories committed for the sprint plus the plan (tasks).
- **Increment:** the working product meeting the Definition of Done.

## User stories and acceptance criteria

**Story format:** *As a* {role}, *I want* {capability}, *so that* {benefit}.

**INVEST** criteria for a good story: **I**ndependent, **N**egotiable, **V**aluable, **E**stimable, **S**mall, **T**estable.

**Example story:**

> As a registered customer, I want to save my card during checkout so that I can pay faster next time.

**Acceptance criteria in Given/When/Then (Gherkin style):**

```gherkin
Scenario: Save a card during checkout
  Given I am logged in as a registered customer
  And I am on the payment page with a valid Visa card entered
  When I tick "Save this card" and the payment succeeds
  Then the card ending 4242 appears in "Saved cards" on my profile
  And only the last 4 digits and expiry are displayed

Scenario: Card is not saved when payment fails
  Given I tick "Save this card"
  When the payment is declined
  Then the card is not saved

Scenario: Guest users cannot save cards
  Given I am checking out as a guest
  Then the "Save this card" option is not shown
```

Testers add the questions a developer may miss. What is the maximum number of saved cards? Can an expired card be saved? Is CVV ever stored? (It must not be — PCI-DSS.) What happens when the user deletes a saved card in the middle of checkout?

## Definition of Ready and Definition of Done

| Definition of Ready (DoR) — the story can enter a sprint | Definition of Done (DoD) — the story is complete |
|---|---|
| Clear story with business value | Code complete and peer-reviewed |
| Acceptance criteria written and agreed | Unit tests written and passing |
| Dependencies identified | Acceptance criteria verified by QA |
| UI designs/mock-ups attached | No open Critical/High defects for the story |
| Estimated by the team | Regression automation updated and green in CI |
| Test data and environment needs known | Documentation updated, deployed to staging |
| Small enough for one sprint | PO accepted |

> [!INTERVIEW] Mention that a story isn't "Done" just because development finished: in a good team, "Done" includes testing and automation. This shows you understand quality as part of the delivery.

## What a tester says in the daily standup

A good update is short and specific:

> "Yesterday I finished testing the saved-cards story: 18 cases, two bugs logged (SHOP-512 high, SHOP-515 low) and automated the happy path. Today I'll retest SHOP-509 once it's deployed and start on the BNPL eligibility story. Blocker: the BNPL sandbox keeps timing out. I've raised it with DevOps, but it may delay the BNPL testing by a day."

Avoid "I tested stuff, no blockers". Mention numbers, defects and risks.

## Kanban (briefly)

| Aspect | Scrum | Kanban |
|--------|-------|--------|
| Cadence | Fixed sprints | Continuous flow |
| Commitment | Sprint backlog | Work-in-progress (WIP) limits |
| Roles | PO, SM, Developers | No prescribed roles |
| Changes | Ideally not mid-sprint | Anytime |
| Metrics | Velocity, burndown | Lead time, cycle time, throughput |
| Good for | Product development | Support and maintenance, ops teams |

For testers in Kanban: a "Testing" column with a WIP limit prevents untested work from piling up.

## Shift-left and shift-right testing

- **Shift-left:** test earlier. Review requirements, give BDD acceptance criteria, write unit/API tests with the developers, run static analysis, and automate in CI on every commit.
- **Shift-right:** test in or near production. Monitoring, canary releases, feature flags, A/B testing, synthetic checks and user feedback.

Both reduce the cost and risk of defects. Modern QA does both.

## Test estimation

Estimation answers "how long will testing take?" Interviewers test whether you can justify a number.

### Factors that influence estimates

Feature complexity and size, number of platforms (browsers and devices), the team's experience, quality of the requirements, environment stability, test data availability, the level of automation, the expected defect rate and retest cycles, and regression scope.

### Technique 1: Work breakdown structure (WBS)

Break the testing work into small tasks and estimate each.

| Task | Hours |
|------|-------|
| Requirement analysis and questions | 4 |
| Test scenario and case design (40 cases) | 12 |
| Test data preparation | 4 |
| Execution, first cycle (40 cases × 15 min) | 10 |
| Defect logging and retesting (about 30% of execution) | 3 |
| Regression on impacted areas | 6 |
| Automation of 10 key cases | 16 |
| Reporting and sign-off | 2 |
| **Total** | **57 hours, about 7.5 person-days** |

### Technique 2: Three-point estimation (PERT)

For each task, estimate Optimistic (O), Most likely (M) and Pessimistic (P):

**E = (O + 4M + P) / 6**, and standard deviation **SD = (P − O) / 6**

Example, testing the BNPL feature: O = 4 days, M = 6 days, P = 14 days.
E = (4 + 24 + 14) / 6 = 42 / 6 = **7 days**. SD = (14 − 4) / 6 ≈ 1.67 days.
A ~95% confidence range is E ± 2 SD ≈ 3.7 to 10.3 days, so you can commit to "about 7 days, at most around 10".

### Technique 3: Test case point / experience-based

- **Experience/analogy:** "A similar payment feature took 6 days last release; this one has one more integration, so 8 days."
- **Test case point analysis:** weight each test case by complexity (simple = 1, medium = 2, complex = 3 points), multiply by a calibrated time per point from history. Example: 20 simple + 15 medium + 5 complex = 20 + 30 + 15 = 65 points × 0.5 h/point = 32.5 hours of execution.
- **Function point based:** derive the test effort from function points of the requirements (used in large, formal projects).
- **Percentage of development:** testing ≈ 30–40% of development effort. It's a rough sanity check only.

### Agile estimation

- **Story points** (Fibonacci 1, 2, 3, 5, 8, 13) estimate relative size **including testing**.
- **Planning poker:** everyone reveals their cards at once. A tester voting 8 while the developers vote 3 starts a useful conversation ("there are 4 payment providers to test").
- **Velocity** (points per sprint) is used for forecasting.

> [!TIP] Always add a buffer for retest cycles and environment issues, and state your assumptions: "This estimate assumes a stable QA environment and builds by day 3." Assumptions protect you when reality changes.

## Risk-based testing (basics)

**Risk = likelihood × impact.** Prioritise testing (and automation) where risk is highest.

| Feature | Likelihood of failure (1–5) | Business impact (1–5) | Risk score | Test priority |
|---------|------------------------------|-----------------------|------------|---------------|
| Payment / checkout | 4 (new BNPL integration) | 5 | 20 | Highest: deep functional + negative + regression + exploratory |
| Login / auth | 2 | 5 | 10 | High |
| Product search | 3 | 3 | 9 | Medium |
| Wishlist | 2 | 2 | 4 | Low: smoke only |
| Footer links | 1 | 1 | 1 | Very low |

**Product risks** (the software may fail: payment errors, data loss) vs **project risks** (testing may fail: late builds, unavailable environments, skill gaps). A test plan lists both with mitigations. Guide 09 covers risk-based strategy for automation in depth.

## From manual to automation: what to automate

| Automate | Keep manual |
|----------|-------------|
| Regression and smoke suites | Exploratory testing |
| Data-driven tests (many input combinations) | Usability and look-and-feel judgement |
| Stable, repeatable critical flows | Features that change every sprint |
| Cross-browser checks | One-time tests |
| API tests | CAPTCHA, physical devices, hardware |
| Tests needing precise calculations or large data | Ad-hoc checks during development |

A good manual test case (atomic, clear data, specific expected result) converts easily into an automated test. That's why manual fundamentals matter even in an SDET interview.

## Interview questions: Agile, estimation and risk

### Beginner

#### Q1. What is the role of a tester in Scrum?

A member of the development team responsible for quality: clarifying acceptance criteria in refinement, estimating test effort in planning, testing stories continuously during the sprint, automating regression, raising blockers in standups, demoing in reviews, and improving the process in retros.

#### Q2. What are acceptance criteria?

Conditions a story must meet to be accepted by the PO, often written as Given/When/Then. They define the scope and are the basis for test cases. Example: "Given an expired coupon, when it's applied, then the message 'Coupon expired' is shown and no discount is given."

#### Q3. What is the Definition of Done?

A shared checklist that every story must satisfy to be considered complete: code reviewed, unit tests passing, acceptance criteria tested, no critical bugs, automation updated, PO acceptance. It ensures a consistent quality standard.

#### Q4. What do you share in the daily standup?

What I completed yesterday (stories tested, bugs found), what I'll do today, and any blockers (environment, builds, data, unclear requirements), with numbers and impact.

### Intermediate

#### Q5. How do you test when requirements are incomplete or changing?

Clarify early with the PO and record decisions on the story. Write scenario-level tests rather than heavy scripts. Use exploratory testing guided by risk. Test against existing similar behaviour and common sense (oracles). Keep automation at the API level, where it's more stable. Flag assumptions in the test report.

#### Q6. Explain three-point estimation with an example.

E = (O + 4M + P) / 6. If testing a feature could take 3 days at best, 5 days most likely and 13 days at worst: (3 + 20 + 13) / 6 = 6 days. It accounts for uncertainty better than a single guess, and the SD = (P − O) / 6 ≈ 1.7 days gives a confidence range.

#### Q7. A story was developed but not tested by the end of the sprint. What happens?

It isn't Done, so it doesn't count toward velocity. It goes back to the backlog (or carries over) after discussion with the PO. In the retro, the team discusses why (late handover, big story, environment issues) and fixes the cause: smaller stories, testing earlier in the sprint, developers helping with testing.

#### Q8. What is the difference between Scrum and Kanban?

Scrum uses fixed-length sprints with planning, review and retro events, defined roles, and velocity. Kanban is a continuous flow with WIP limits and no fixed iterations, measuring lead and cycle time. Scrum suits feature development; Kanban suits support and maintenance work with unpredictable arrivals.

### Advanced

#### Q9. How do you ensure testing doesn't become a bottleneck at the end of the sprint?

- Shift-left: refine stories with test scenarios and get early builds or feature flags.
- Split stories smaller so they flow into QA continuously.
- Developers write unit and API tests; testers pair on them.
- Automate in-sprint (not "next sprint").
- Use WIP limits so developers swarm on testing instead of starting new stories.
- Get stable environments and test data in advance.

#### Q10. How would you estimate automation effort for an existing manual regression suite of 500 cases?

Classify the cases: automatable vs not, and simple/medium/complex. Estimate the framework setup separately (e.g. 5–10 days for an existing app if no framework exists). Use historical rates (e.g. simple 1 h, medium 2–3 h, complex 4–6 h, including debugging and review). Add maintenance and flakiness buffers (15–20%). Prioritise by risk and run frequency, then deliver in increments: smoke first, then P1 regression. Example: 300 automatable cases = 120 simple (120 h) + 140 medium (350 h) + 40 complex (200 h) = 670 h, plus 15% buffer ≈ 770 h ≈ 96 person-days. Then plan with the team's capacity.

#### Q11. How do you do risk-based testing under a tight deadline?

List the features and changes, rate likelihood (complexity, new code, defect history) and impact (revenue, users, compliance), and compute the risk scores. Test the highest-risk items deeply first, medium ones with happy path plus key negatives, and low ones with smoke only. Communicate the untested scope and residual risk to stakeholders in writing.

### Scenario and tricky

#### Q12. The PO wants to add a new story in the middle of the sprint. What do you, as the tester, say?

Raise the testing impact transparently: "Adding this means about 2 days of test effort. We'd need to drop or reduce something of similar size, or accept less regression." The team and the PO negotiate. In Scrum, the sprint goal shouldn't be endangered. Urgent changes can be swapped with lower-priority items.

#### Q13. Developers in your team say "QA will catch it". How do you change this mindset?

Promote whole-team quality: share defect trends and root causes in retros, propose a DoD that includes unit tests and code review, pair with developers to write tests, give developers easy access to automated suites to run before merging, and celebrate bugs prevented, not just bugs found. Make quality metrics team metrics, not QA metrics.

> [!FOLLOWUP] "What's your team's sprint length and velocity?" (Have real-sounding numbers, e.g. "2-week sprints, 30–35 points, 6 developers + 2 QA"). "Which agile tools did you use?" (Jira boards, Confluence, TestRail/Xray). "Have you worked with BDD?" (Explain Given/When/Then acceptance criteria; Cucumber/playwright-bdd in Guide 09).
