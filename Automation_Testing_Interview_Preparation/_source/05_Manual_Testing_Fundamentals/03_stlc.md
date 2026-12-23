# STLC and Entry/Exit Criteria

The **Software Testing Life Cycle (STLC)** is the sequence of testing activities, each with defined entry criteria, activities, exit criteria and deliverables. While SDLC covers the whole product, STLC covers only testing — but it runs *inside* SDLC.

## STLC phases overview

```mermaid
flowchart LR
  RA["1. Requirement analysis"] --> TP["2. Test planning"]
  TP --> TD["3. Test case design"]
  TD --> ES["4. Environment setup"]
  ES --> TE["5. Test execution"]
  TE --> TC["6. Test cycle closure"]
  TD -.->|"can run in parallel"| ES
  TE -->|"defects fixed, retest and regression"| TE
```

| Phase | Entry criteria | Key activities | Exit criteria | Deliverables |
|---|---|---|---|---|
| 1. Requirement analysis | Requirements (SRS, stories) available; architecture overview | Identify testable requirements, clarify doubts with BA/PO, identify test types, automation feasibility | Questions answered; testable requirements list signed off | Requirement queries log, RTM (initial), automation feasibility report |
| 2. Test planning | Requirements analysed; effort inputs | Define scope, approach, estimation, resources, schedule, tools, risks, entry/exit criteria | Test plan reviewed and approved | Test plan, effort estimate |
| 3. Test case design | Approved plan; requirements baselined | Write scenarios and test cases, review, prepare test data, scripts for automation | Test cases reviewed and approved; data ready | Test scenarios, test cases, test data, RTM updated, automation scripts |
| 4. Environment setup | Environment design/needs known; test plan | Set up servers, DB, URLs, accounts, third-party sandboxes; deploy build; smoke test | Environment ready; smoke test passed | Ready environment, smoke test results |
| 5. Test execution | Test cases ready; environment ready; build deployed; smoke passed | Execute tests, log defects, retest fixes, regression, update RTM | All planned tests executed; exit criteria met (pass %, no open critical) | Execution reports, defect reports, updated RTM |
| 6. Test cycle closure | Execution complete; defect status known | Evaluate exit criteria, metrics, lessons learned, archive testware | Closure report signed | Test summary report, metrics, lessons learned |

> [!INTERVIEW] "Each STLC phase has entry criteria to start it, activities, exit criteria to finish it and deliverables. For example, I don't start execution until the build has passed smoke testing on a stable environment — that's an entry criterion."

## Phase 1: Requirement analysis

**Goal:** understand *what* to test and find requirement defects before any code is written.

What the tester does:
- Reads the SRS or user stories and the acceptance criteria.
- Separates **functional** (fund transfer to beneficiary) and **non-functional** (transfer confirmation within 3 seconds; session timeout at 5 minutes) requirements.
- Raises questions — for a leave portal: "Can an employee apply leave for a public holiday? Can a manager approve their own leave? What if two leave requests overlap?"
- Identifies what can be automated (stable, repeatable flows) and what needs manual or exploratory testing.
- Starts the **RTM** with requirement IDs.

Sample **requirement query log**:

| # | Requirement | Question | Raised to | Answer | Status |
|---|---|---|---|---|---|
| 1 | REQ-LV-04 Apply leave | Can leave be applied for past dates? | BA | Only up to 7 days back with reason | Closed |
| 2 | REQ-LV-07 Approve leave | Who approves if manager is on leave? | PO | Skip-level manager | Closed |
| 3 | REQ-LV-09 Balance | Is half-day leave deducted as 0.5? | BA | Yes | Closed |

## Phase 2: Test planning

**Goal:** decide *how* testing will be done. Typically the test lead/manager writes the plan; experienced testers contribute estimates and risks. Main sections: scope, out of scope, approach, test types, environments, entry/exit criteria, schedule, resources, risks, deliverables, tools. (Full sample plan in the Test Planning chapter.)

## Phase 3: Test case design

**Goal:** create the testware. Write high-level **scenarios** first, then detailed **test cases** with steps, data and expected results, using techniques like equivalence partitioning and boundary value analysis. Peer review the cases. Prepare **test data** (accounts with zero balance, accounts at limit, blocked accounts). Map each test case to requirements in the RTM.

## Phase 4: Test environment setup

**Goal:** make a production-like place to test. Activities: configure the application servers, database, test accounts, third-party sandboxes (payment gateway sandbox, SMS stub), browsers/devices, and deploy the build. Often done by DevOps, but testers verify it with a **smoke test**.

> [!WARNING] A common mistake is to start full execution on an environment nobody verified. Half a day later the team discovers the payment sandbox was pointing to the wrong merchant ID, and every checkout failure was an environment issue. Always run a smoke test first.

## Phase 5: Test execution

**Goal:** run the tests and report results.

- Execute test cases in priority order (P1 first).
- Mark each case Pass / Fail / Blocked / Not run / Skipped.
- Log defects with clear steps and evidence; link them to test cases.
- **Retest** fixed defects; run **regression** around changed areas.
- Track daily progress (executed vs planned, pass %, defects by severity).

A typical execution cycle looks like this:

```mermaid
sequenceDiagram
  participant Dev as Developer
  participant Env as QA environment
  participant QA as Tester
  Dev->>Env: Deploy build 1.4.0
  QA->>Env: Smoke test
  QA->>QA: Execute planned test cases
  QA->>Dev: Log defects in Jira
  Dev->>Env: Deploy build 1.4.1 with fixes
  QA->>Env: Retest fixed defects
  QA->>Env: Regression around fixes
  QA->>Dev: Close or reopen defects
```

## Phase 6: Test cycle closure

**Goal:** evaluate and learn. Check whether exit criteria are met, prepare the **test summary report** (scope, executed/passed/failed, defects by severity and status, open risks, recommendation), collect metrics, hold a lessons-learned meeting, and archive test cases, data and reports for future releases.

## Entry and exit criteria

**Entry criteria** are the conditions that must be true to *start* an activity. **Exit criteria** are the conditions that must be true to *finish* it. They stop teams from wasting effort (testing an unstable build) and from stopping too early (releasing with critical bugs). In Agile, the equivalents are the **Definition of Ready** (entry for a story) and **Definition of Done** (exit for a story).

### Example: system testing of an e-commerce release

| Entry criteria for system testing | Exit criteria for system testing |
|---|---|
| Requirements/stories baselined and reviewed | 100% of planned P1 and P2 test cases executed |
| Test cases written, reviewed and approved | At least 95% overall pass rate |
| Unit and integration testing completed by dev with report | 0 open Critical/Blocker defects; 0 open High without workaround |
| Build deployed on QA environment with release notes | All open Medium/Low defects reviewed and deferred with PO approval |
| Smoke test passed | Regression suite passed on final build |
| Test data and payment sandbox available | RTM shows every requirement covered |
| No open blocker from previous cycle | Test summary report shared and signed off |

### Suspension and resumption criteria

Test plans also define when to **pause** testing and when to **resume** it.

| Suspension criteria (stop testing) | Resumption criteria (restart) |
|---|---|
| Smoke test fails on new build | New build passes smoke test |
| Blocker defect stops > 30% of test cases (e.g. login broken) | Blocker fixed and verified |
| Environment down or unstable for more than 4 hours | Environment restored and verified |
| Major requirement change invalidates test cases | Test cases updated and approved |

## SDLC vs STLC

| Aspect | SDLC | STLC |
|---|---|---|
| Scope | Entire software development | Only testing activities |
| Goal | Build and deliver quality software | Verify and validate the software |
| Phases | Requirements, planning, design, coding, testing, deployment, maintenance | Requirement analysis, test planning, test design, environment setup, execution, closure |
| Performed by | Whole team: BA, architects, devs, testers, ops | Mainly testers, test lead, with support from devs/ops |
| Relationship | Parent process | Runs within SDLC, starts in its requirement phase |
| Output | Working software | Test plan, cases, defects, reports |

```mermaid
flowchart TB
  subgraph SDLC
    A[Requirements] --> B[Design] --> C[Development] --> D[Testing] --> E[Deployment]
  end
  subgraph STLC
    S1["Req analysis"] --> S2["Planning"] --> S3["Test design"] --> S4["Env setup"] --> S5["Execution"] --> S6["Closure"]
  end
  A -.-> S1
  B -.-> S3
  D -.-> S5
  E -.-> S6
```

## STLC in Agile

In Scrum the six phases do not disappear — they shrink and repeat **per story and per sprint**:

| STLC phase | Agile equivalent |
|---|---|
| Requirement analysis | Backlog refinement, three amigos, acceptance criteria |
| Test planning | Sprint planning (test tasks, estimates) + a lean test strategy for the product |
| Test design | Scenarios/checklists per story during development |
| Environment setup | Ephemeral or shared QA environment, CI pipeline |
| Execution | Story testing during the sprint, automation in CI |
| Closure | Sprint review demo, retrospective, release test report |

## Interview questions: STLC

### Beginner

#### Q1. What is STLC?

STLC is the sequence of testing phases — requirement analysis, test planning, test case design, environment setup, test execution and test cycle closure — each with entry criteria, activities, exit criteria and deliverables. It makes testing systematic and measurable.

#### Q2. What are entry and exit criteria?

Entry criteria are preconditions to start an activity (e.g. build deployed and smoke passed before execution). Exit criteria are conditions to finish it (e.g. all P1 cases executed, 95% pass rate, no open critical defects). They are defined in the test plan.

#### Q3. What deliverables come out of STLC?

Requirement query log, RTM, test plan, test estimates, test scenarios, test cases, test data, automation scripts, environment smoke report, execution reports, defect reports, test summary report and lessons learned.

### Intermediate

#### Q4. What is the difference between SDLC and STLC?

SDLC covers the whole software development from requirements to maintenance, performed by the whole team. STLC covers only testing activities, performed mainly by testers, and runs inside SDLC — starting as early as SDLC's requirement phase.

#### Q5. Can test case design and environment setup run in parallel?

Yes. They have different owners (testers vs DevOps/admins) and independent inputs. Running them in parallel saves time. Execution needs both to be complete.

#### Q6. What happens in test cycle closure?

We check exit criteria, compile metrics (executed, pass %, defects by severity, defect leakage, DRE), prepare the test summary report with recommendations and known issues, hold lessons-learned, and archive the testware for reuse.

#### Q7. What are suspension and resumption criteria?

Suspension criteria define when testing should stop temporarily — failed smoke, a blocker that prevents most tests, unstable environment. Resumption criteria define when it can restart — a new build passes smoke, blocker fixed, environment verified. They prevent wasted effort and misleading results.

### Advanced

#### Q8. How do you decide exit criteria for a project?

Based on risk and context: domain criticality, contract, release frequency. Typical criteria: coverage (all requirements mapped and tested), execution (100% of P1/P2 run), quality (pass rate threshold, zero critical open, agreed limits for medium), regression green on the final build, and stakeholder sign-off. For a banking app I would require zero open high-severity security and data-integrity defects; for an internal tool the thresholds can be lighter.

#### Q9. What if exit criteria are not met by the release date?

Testing reports the facts: what was not executed, which defects are open, and the risk they represent. Options: delay the release, release with known issues and workarounds (documented in release notes), descope the risky feature behind a feature flag, or plan a quick patch. The business/PO decides; testers do not "sign off" blindly.

#### Q10. How does STLC work in Agile?

All phases happen in a compressed, repeated way per story: analysis in refinement, planning in sprint planning, design while development happens, execution as soon as the story is built, and closure via the sprint review and retrospective. Entry and exit criteria are expressed as the Definition of Ready and Definition of Done.

### Scenario-based

#### Q11. The build arrives, but login fails. What do you do?

Login failure blocks almost all test cases, so smoke fails. I log a blocker defect with evidence, inform the developer and lead immediately, apply suspension criteria (stop execution on that build), and meanwhile use the time for test design, test data preparation or testing modules reachable without login (e.g. public product catalogue). Execution resumes when a fixed build passes smoke.

#### Q12. You get requirements with no acceptance criteria. Which STLC phase handles this and how?

Requirement analysis. I log the gaps in the requirement query log, propose draft acceptance criteria with examples (e.g. Given/When/Then for leave approval), review them with the BA/PO, and do not consider the requirement "testable" until they are agreed.

### Tricky

#### Q13. Does STLC start after development?

No. STLC starts with requirement analysis, which happens during SDLC's requirement phase — long before any code exists.

#### Q14. Are entry criteria the same as preconditions of a test case?

No. Entry criteria apply to a whole phase or test level (e.g. "smoke passed" before system testing). Preconditions apply to one test case (e.g. "user is logged in and has ₹5,000 balance").

### Frequently asked

#### Q15. What is a test summary report?

The closure document that summarises a test cycle: scope tested, environment, test cases planned/executed/passed/failed/blocked, defects by severity and status, deviations from plan, open risks and known issues, metrics, and a recommendation (go / no-go / go with conditions).

> [!FOLLOWUP] Follow-ups: "What is an RTM and when is it created?" · "Who writes the test plan?" · "What is the Definition of Done in your team?"
