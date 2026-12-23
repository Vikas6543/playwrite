# SDLC and Development Models

The **Software Development Life Cycle (SDLC)** is the structured sequence of activities used to plan, build, test, deliver and maintain software. Interviewers ask about SDLC to check whether you understand *where testing fits* and how the model changes your daily work.

## SDLC phases

| Phase | What happens | Key output | Tester's involvement |
|---|---|---|---|
| 1. Requirement gathering and analysis | BA/PO collects business needs from stakeholders, feasibility study | BRS / SRS / user stories | Review requirements for testability, ambiguity, missing cases; start RTM |
| 2. Planning | Scope, effort, cost, schedule, resources, risks | Project plan | Provide test estimates, identify test environment needs |
| 3. Design | High-level design (architecture) and low-level design (modules, DB, APIs) | HLD, LLD, DB schema, UI mockups | Review designs, plan integration tests, identify test data needs |
| 4. Development (coding) | Developers implement modules, write unit tests | Source code, builds | Prepare test cases, test data; unit tests by devs; early API checks |
| 5. Testing | Execute integration, system, regression, non-functional tests | Test results, defects, reports | Main execution phase, defect reporting, retesting |
| 6. Deployment | Release to production (sometimes staged) | Live software, release notes | Smoke test in production, verify deployment |
| 7. Maintenance | Bug fixes, enhancements, patches | Patches, new versions | Regression for patches, analysing production issues |

```mermaid
flowchart LR
  A[Requirements] --> B[Planning] --> C[Design] --> D[Development] --> E[Testing] --> F[Deployment] --> G[Maintenance]
  G -->|"feedback and change requests"| A
```

> [!INTERVIEW] "SDLC describes how the whole product is built; STLC describes how testing is planned and executed inside it. As a tester I contribute in every SDLC phase — not only the testing phase — starting with requirement reviews."

### Common requirement documents

| Document | Full form | Written by | Content |
|---|---|---|---|
| BRS / BRD | Business Requirement Specification / Document | Business analyst with client | High-level business needs: "Customers should be able to transfer money to saved beneficiaries" |
| SRS | Software Requirement Specification | BA / system analyst | Functional and non-functional requirements in detail: limits, validations, response times |
| FRS | Functional Requirement Specification | BA / architect | Detailed functional behaviour of each feature |
| User story | — | Product owner (Agile) | "As a customer I want to transfer money so that I can pay my rent" + acceptance criteria |

## Waterfall model

The **waterfall** model is linear and sequential: each phase must finish (and usually be signed off) before the next begins. Testing is a separate phase after development.

```mermaid
flowchart TD
  R[Requirements] --> D[Design]
  D --> I[Implementation]
  I --> T[Testing]
  T --> DP[Deployment]
  DP --> M[Maintenance]
```

**When to use:** requirements are clear, fixed and well understood; short or regulated projects; technology is mature. Example: a government payroll module whose rules are defined by law, or a fixed-scope migration.

| Advantages | Disadvantages |
|---|---|
| Simple, easy to manage, clear milestones | Testing starts late — defects found late are expensive |
| Strong documentation | Changes are hard and costly |
| Good for fixed-price contracts | Working software appears only at the end |
| Easy to estimate for stable scope | Customer feedback comes too late |

**Tester's life in waterfall:** long requirement and test-design phase, a big test execution phase with many builds, formal sign-offs, heavy documentation (test plan, test cases, RTM, test summary report).

## V-model

The **V-model** (Verification and Validation model) is an extension of waterfall where **each development phase has a corresponding test phase**. Test planning and design start in parallel with development phases, so testing starts early (static testing on the left, dynamic testing on the right).

```mermaid
flowchart TD
  BR["Business requirements"] --> SR["System requirements"]
  SR --> HLD["High-level design"]
  HLD --> LLD["Low-level design"]
  LLD --> CODE["Coding"]
  CODE --> UT["Unit testing"]
  UT --> IT["Integration testing"]
  IT --> ST["System testing"]
  ST --> UAT["Acceptance testing"]
  BR -.->|"UAT plan designed"| UAT
  SR -.->|"system test plan"| ST
  HLD -.->|"integration test plan"| IT
  LLD -.->|"unit test plan"| UT
```

| Left side (verification) | Matching right side (validation) |
|---|---|
| Business requirements | User acceptance testing |
| System requirements (SRS) | System testing |
| High-level design | Integration testing |
| Low-level design | Unit testing |

**When to use:** safety-critical or regulated systems (medical, automotive, banking core), stable requirements, high need for traceability.

| Advantages | Disadvantages |
|---|---|
| Testing activities start early (test design per phase) | Still rigid; changes are costly |
| Clear traceability between requirement and test level | No working software until late |
| Defects in requirements/design found by reviews | Not suitable for evolving requirements |

> [!TIP] Interview line: "Waterfall says *test after build*; V-model says *plan the test while you define what to build*."

## Iterative and incremental models

- **Incremental:** the product is delivered in pieces (increments). Each increment adds working functionality. E.g. food delivery v1 = browse and order with cash; v2 = online payment; v3 = live tracking.
- **Iterative:** the product is built through repeated cycles; each iteration refines and improves the previous version. E.g. the first checkout is basic, then refined with saved cards, then with one-click buy.

Most modern processes (including Agile) are **both iterative and incremental**.

```mermaid
flowchart LR
  I1["Increment 1: browse and cash order"] --> I2["Increment 2: online payment"] --> I3["Increment 3: live tracking"] --> I4["Increment 4: ratings and offers"]
```

| Advantages | Disadvantages |
|---|---|
| Working software early; feedback early | Needs good architecture planning up front |
| Easier to test and debug smaller pieces | Regression grows with every increment |
| Lower initial delivery risk | Total cost may be higher |

**Tester impact:** each increment needs testing of new features **plus regression** of previous increments — this is where regression suites and automation become important.

## Spiral model

The **spiral** model (Barry Boehm) combines iterative development with **explicit risk analysis**. Each loop of the spiral has four quadrants:

1. Determine objectives, alternatives and constraints.
2. Identify and resolve risks (prototypes, analysis).
3. Develop and test.
4. Plan the next iteration (customer evaluation).

```mermaid
flowchart LR
  A["1. Objectives"] --> B["2. Risk analysis and prototype"]
  B --> C["3. Develop and test"]
  C --> D["4. Review and plan next loop"]
  D -->|"next spiral, bigger scope"| A
```

**When to use:** large, expensive, high-risk projects with unclear requirements — e.g. a new core banking platform, a new trading engine.

| Advantages | Disadvantages |
|---|---|
| Strong risk management | Complex and expensive to manage |
| Prototypes clarify unclear requirements | Needs risk-analysis expertise |
| Flexible to changes | Not suitable for small projects |

## Agile model

**Agile** is an iterative, incremental approach built on the Agile Manifesto values: individuals and interactions, working software, customer collaboration and responding to change. Work is delivered in short iterations (sprints of 1–4 weeks), each producing potentially shippable software. Testing happens **continuously inside each sprint**, not as a separate phase. Scrum and Kanban are the most common frameworks (covered in detail in the Agile chapter).

```mermaid
flowchart LR
  PB[Product backlog] --> SP[Sprint planning]
  SP --> S["Sprint: design, code, test together"]
  S --> INC[Potentially shippable increment]
  INC --> RV[Review and retrospective]
  RV --> PB
```

| Advantages | Disadvantages |
|---|---|
| Fast feedback, frequent delivery | Less documentation can cause knowledge gaps |
| Embraces changing requirements | Needs committed, collaborative customer/PO |
| Testers involved from day one | Regression pressure every sprint — needs automation |
| Quality is a whole-team responsibility | Hard to estimate fixed scope/price |

## DevOps model

**DevOps** extends Agile by bringing development and operations together with automation of build, test, deploy and monitoring — **continuous integration, continuous delivery/deployment, continuous testing and continuous monitoring**. The goal is to release small changes frequently and safely.

```mermaid
flowchart LR
  P[Plan] --> C[Code] --> B[Build] --> T[Test] --> R[Release] --> D[Deploy] --> O[Operate] --> M[Monitor]
  M -->|"feedback"| P
```

**Tester impact:** automated tests run on every commit; testers focus on automation, test strategy, exploratory testing, testing in production (monitoring, feature flags) and quality gates. (Pipelines and tooling are covered in the CI/CD guide.)

## Comparison of SDLC models

| Model | Flow | Requirements | When testing starts | Customer involvement | Risk handling | Best for |
|---|---|---|---|---|---|---|
| Waterfall | Linear | Fixed, clear | After coding | Start and end | Low | Small, stable, regulated scope |
| V-model | Linear with paired test levels | Fixed, clear | Test planning from requirements | Start and end | Medium | Safety-critical, high traceability |
| Incremental | Pieces delivered one by one | Mostly known, delivered in parts | Each increment | Per increment | Medium | Products that can ship in modules |
| Iterative | Repeated refinement cycles | Evolving | Each iteration | Per iteration | Medium | Products refined through feedback |
| Spiral | Iterative loops with risk analysis | Unclear, high risk | Each loop | Each loop | High (explicit) | Large, costly, risky projects |
| Agile | Short sprints | Changing | Day one, continuous | Continuous | High (frequent feedback) | Most modern web/mobile products |
| DevOps | Continuous pipeline | Changing | Every commit (continuous testing) | Continuous, plus production data | High (small changes, monitoring) | SaaS with frequent releases |

> [!INTERVIEW] "In my current project we follow Agile Scrum with two-week sprints. Testing happens within the sprint: I review stories in refinement, write scenarios during development, test stories as soon as they reach QA, and our automated regression runs in the CI pipeline."

### Other models worth recognising

| Model | One-line description |
|---|---|
| Big Bang | No formal process; code first, test whatever comes. Tiny or experimental projects only. |
| Prototype model | Build a quick prototype to clarify requirements, then build the real system. |
| RAD (Rapid Application Development) | Component-based, time-boxed fast development with heavy user involvement. |
| Scaled Agile (SAFe) | Agile at enterprise scale: multiple teams coordinated via Program Increments (PI). |

## Interview questions: SDLC

### Beginner

#### Q1. What is SDLC?

SDLC is the structured process for developing software: requirement analysis, planning, design, development, testing, deployment and maintenance. It gives a predictable way to deliver quality software on time and on budget. Different models (waterfall, V, Agile) arrange these phases differently.

#### Q2. What is the waterfall model?

A linear, sequential model where each phase is completed before the next one starts, with testing as a separate phase after coding. It suits stable, well-understood requirements but makes changes costly and finds defects late.

#### Q3. What is the V-model?

An extension of waterfall where every development phase has a corresponding testing phase: business requirements ↔ UAT, system requirements ↔ system testing, high-level design ↔ integration testing, low-level design ↔ unit testing. Test planning starts in parallel with each development phase.

#### Q4. What is Agile?

An iterative and incremental approach where software is built in short time-boxed iterations, with continuous customer feedback and testing inside every iteration. It values working software, collaboration and responding to change.

### Intermediate

#### Q5. Difference between waterfall and V-model?

Both are sequential, but in waterfall testing begins only after coding, while in the V-model test planning and design for each level begin during the matching development phase. V-model therefore finds requirement and design defects earlier through reviews and gives clear traceability between levels.

#### Q6. Difference between iterative and incremental?

Incremental means building the product in pieces where each piece adds new functionality (cart, then payment, then tracking). Iterative means repeatedly refining the same product through cycles (basic checkout, then improved checkout). Agile combines both.

#### Q7. Which SDLC model would you choose for a banking core-system migration with fixed regulations?

The V-model, or waterfall with strong reviews. The requirements are fixed by regulation, traceability and documentation are mandatory for auditors, and each test level can be planned against its specification. If parts of the scope are uncertain (new customer-facing features), a hybrid with Agile delivery for those parts is reasonable.

#### Q8. What is the role of a tester in the requirement phase?

Review requirements for clarity, completeness, consistency and testability; raise questions about edge cases and non-functional needs; identify risks; begin the RTM; and estimate testing effort. Example question I raised: "What happens to a pending transfer if the beneficiary is deleted?"

### Advanced

#### Q9. Why is the spiral model called risk-driven?

Because every loop contains an explicit risk-analysis quadrant where the team identifies the highest risks and resolves them — often through prototypes — before committing to development. The scope of each loop is decided by risk, not by a fixed sequence.

#### Q10. How does DevOps change the tester's role?

Testing becomes continuous and largely automated in the pipeline. The tester designs a layered test strategy (unit, API, UI), builds and maintains automation, defines quality gates, performs exploratory testing on new changes, collaborates on monitoring and production checks, and analyses failures fast because releases happen frequently.

#### Q11. Is Agile a methodology or a mindset?

Agile is a set of values and principles (a mindset). Scrum, Kanban and XP are frameworks/methodologies that implement those values. Saying "we follow Agile" usually means a specific framework like Scrum.

### Scenario-based

#### Q12. Requirements keep changing every week. Which model fits, and how do you test?

Agile (Scrum or Kanban). Short iterations absorb change. As a tester I would keep test documentation light (scenarios, checklists), write acceptance criteria with the PO, test each story inside the sprint, automate stable regression flows, and run exploratory sessions on changed areas.

#### Q13. Your company uses waterfall and testing gets only 2 weeks at the end. How do you reduce risk?

Push for early involvement: review requirements and designs (static testing), prepare test cases and data during development, ask for early builds of critical modules, prioritise by risk so the most important tests run first, run smoke tests on every build to reject unstable builds quickly, and report residual risk clearly at the end.

### Tricky

#### Q14. Is testing a phase in Agile?

No. Testing is an activity performed continuously throughout the sprint by the whole team, not a separate phase. Stories are tested as soon as they are developed, and a story is not "done" until it is tested.

#### Q15. Is the V-model a testing model or a development model?

It is a development lifecycle model that makes testing explicit — it pairs each development phase with a testing level. People often call it a "testing model" because of that emphasis.

#### Q16. Does Agile mean no documentation?

No. The manifesto values working software *more than* comprehensive documentation, not *instead of* it. Agile teams document what is useful: acceptance criteria, test charters, automated tests as living documentation, and a lean test strategy.

### Frequently asked

#### Q17. Which SDLC model does your current project follow?

Answer with your real process. Template: "We follow Scrum with 2-week sprints, 7 developers and 2 testers. We have refinement, planning, daily standups, review and retro. I test stories within the sprint, maintain regression automation in Playwright, and we release every two sprints after a regression cycle on staging."

#### Q18. What are the disadvantages of waterfall?

Late testing, expensive changes, late customer feedback, high risk of building the wrong thing, and long time before any working software exists.

> [!FOLLOWUP] Follow-ups: "What is the difference between SDLC and STLC?" (next chapter) · "What is a hybrid model?" (e.g. waterfall for planning and contracts, Agile sprints for delivery) · "What is SAFe?"
