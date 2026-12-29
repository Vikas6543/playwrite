# Test Levels, Methods and Types

Interviewers often mix three different ideas in one question: "Is integration testing black box or white box? Is it functional?" The answer is easier when you keep three separate dimensions in mind:

| Dimension | Answers the question | Values |
|---|---|---|
| Test **level** | *How much* of the system is under test? | Unit, integration, system, acceptance |
| Test **method** (approach) | *How much do I know* about the internals? | White box, black box, grey box |
| Test **type** | *What quality attribute* am I checking? | Functional, performance, security, usability, compatibility... |

Any real test is a combination of the three. Example: "API-level integration test of the payment service, grey box, functional" — or "system-level load test of the search page, black box, non-functional".

> [!INTERVIEW] "Levels tell me the scope, methods tell me my knowledge of internals, and types tell me the quality characteristic. They are independent — a system test can be functional or non-functional, and black box or grey box."

## Testing levels

```mermaid
flowchart BT
  U["Unit testing - one function or class"] --> I["Integration testing - modules and services together"]
  I --> S["System testing - complete application end to end"]
  S --> A["Acceptance testing - business and users decide"]
```

| Level | Scope | Who | Environment | Based on | Example (food delivery app) |
|---|---|---|---|---|---|
| Unit | Single function, method, class, component | Developers | Developer machine, CI | Low-level design, code | `calculateDeliveryFee(distanceKm)` returns ₹30 for 0–3 km |
| Integration | Interfaces between modules, services, DB, third parties | Developers and testers | Integration / QA env | High-level design, API contracts | Order service correctly calls the restaurant service and the payment gateway |
| System | Complete integrated application against requirements | Independent testers | QA / staging, production-like | SRS, user stories | Browse, add to cart, pay, track order, rate — all features and NFRs |
| Acceptance | Is it ready for the business and users? | Customer, PO, business users | UAT / pre-prod | Business requirements, contracts | Restaurant partners and ops team validate the new "scheduled order" feature |

### Unit testing

A **unit** is the smallest testable part — a function, a method, a React component. Unit tests are written and run by developers, are fast (milliseconds), isolated (dependencies are replaced by mocks/stubs) and run on every commit.

Why a tester should care: if unit coverage is strong for business rules (fee calculation, tax rounding, leave balance), system tests can focus on flows and integration instead of re-testing every arithmetic branch through the UI. In interviews, mention that you **review** unit test coverage for risky logic and suggest missing cases ("did we test a distance of exactly 3.0 km?").

### Integration testing

Integration testing checks that units or components **work together**: data passes correctly across interfaces, contracts match, error handling between modules works.

Two sub-levels are often named:

| Sub-level | What integrates | Example |
|---|---|---|
| Component integration | Modules inside one application | Cart module and pricing module inside the e-commerce backend |
| System integration | The application with external systems | E-commerce app with payment gateway, SMS provider, courier API, ERP |

Typical integration defects:
- Field mapping errors (`amount` sent in paise, received as rupees — a ₹500 order charged ₹50,000).
- Date/time zone mismatches between services.
- Missing error handling when a downstream service times out.
- Contract changes (a field renamed in one service but not the consumer).

#### Stubs and drivers

When a module needs another module that is not ready yet, we replace it with a dummy:

| Dummy | Replaces | Used in | Example |
|---|---|---|---|
| **Stub** | A *called* (lower-level) module | Top-down integration | Order module is ready, payment module is not — a stub always returns "payment success" |
| **Driver** | A *calling* (higher-level) module | Bottom-up integration | Payment module is ready, checkout UI is not — a driver program calls the payment API with test inputs |

> [!TIP] Memory hook: a **stub** sits *below* (it is called), a **driver** sits *above* (it drives/calls). "Stub = stand-in for the callee; driver = stand-in for the caller."

#### Integration approaches

Consider a banking app with this structure:

```mermaid
flowchart TD
  UI["Mobile banking UI"] --> TR["Transfer module"]
  UI --> AC["Accounts module"]
  TR --> LIM["Limit check service"]
  TR --> CORE["Core banking adapter"]
  AC --> CORE
```

| Approach | How it works | Needs | Advantages | Disadvantages |
|---|---|---|---|---|
| **Big bang** | Integrate all modules at once, then test | Nothing extra | Simple; fine for small systems | Hard to isolate the cause of failures; testing starts late |
| **Top-down** | Start from top module (UI), add lower modules one by one | Stubs for lower modules | Early working skeleton of the main flow; design flaws in control flow found early | Lower-level logic tested late; many stubs needed |
| **Bottom-up** | Start from lowest modules (core adapter, limit check), move upward | Drivers for upper modules | Critical low-level logic tested early and thoroughly; no stubs | No visible end-to-end flow until late; drivers needed |
| **Sandwich (hybrid)** | Top-down and bottom-up in parallel, meeting in the middle layer | Both stubs and drivers | Fastest for large systems with layered teams | Costlier coordination; middle layer tested last |
| **Incremental** (general term) | Add and test one module at a time | Stubs or drivers | Easy defect localisation | Takes longer to plan |

```mermaid
flowchart LR
  subgraph TopDown["Top-down"]
    T1["UI"] --> T2["Transfer"] --> T3["Stub: limit check"]
  end
  subgraph BottomUp["Bottom-up"]
    B1["Driver: test harness"] --> B2["Limit check"] --> B3["Core adapter"]
  end
```

> [!INTERVIEW] "In my project we effectively did bottom-up integration at the API level: services were tested with API tests first (the test harness acted as the driver), and the UI was integrated later. For third-party services not yet available — like the SMS provider — we used a stub that always returned success, and later a sandbox."

### System testing

System testing evaluates the **complete, integrated application** against the specified requirements — functional and non-functional — in an environment as close to production as possible. It is usually done by an independent test team and is mostly black box.

What system testing covers for an HR leave portal:
- All functional flows: apply, approve, reject, cancel, balance update, holiday calendar, reports.
- Role-based access: employee, manager, HR admin.
- Non-functional: response time, session timeout, browser compatibility, accessibility.
- Interfaces: payroll integration receives approved leave for salary deduction, email notifications sent.

### Acceptance testing

Acceptance testing answers: **"Is the system acceptable for release, and does it meet business needs?"** It is the final validation before go-live.

| Type | Who | Where | Purpose |
|---|---|---|---|
| **UAT** (user acceptance) | Real business users / client | UAT environment | Validate real-world workflows |
| **Alpha** testing | Internal users (staff, testers not on the team) | Developer's site / internal | Find issues before external release |
| **Beta** testing | Limited real external users | Users' own environment (real devices, real networks) | Feedback on real usage before general release |
| **Operational acceptance (OAT)** | Ops / sysadmins | Pre-prod | Backup/restore, failover, monitoring, deployment, maintenance |
| **Contract acceptance** | Client vs vendor | — | Verify contract acceptance criteria |
| **Regulatory acceptance** | Auditors, regulators | — | Compliance (RBI, HIPAA, GDPR) |

#### Alpha vs beta

| Aspect | Alpha | Beta |
|---|---|---|
| Performed by | Internal employees | Real end users (selected group or public) |
| Location | Developer's organisation | Users' own environment |
| Environment | Controlled | Uncontrolled, real-world |
| Timing | Before beta, near end of development | After alpha, before general release |
| Kind of issues found | Functional bugs, crashes | Usability, compatibility, real-network, real-data issues |
| Example | Food delivery staff order lunch through the new app for two weeks | 5% of users in one city get the new checkout via the Play Store beta channel |

#### What the tester does in UAT

UAT is owned by the business, but testers usually **support** it: prepare the UAT environment and data, write UAT scenarios in business language, train users, collect and triage feedback (defect vs change request), and retest fixes. A tester who "runs UAT on behalf of the users" defeats its purpose — users must validate.

## White box, black box and grey box testing

| Aspect | Black box | White box | Grey box |
|---|---|---|---|
| Knowledge of internals | None — only inputs/outputs | Full — code, logic, structure | Partial — architecture, DB schema, APIs, logs |
| Basis | Requirements, specs, user stories | Code, design | Specs plus design knowledge |
| Done by | Testers, users | Developers, technical testers | Testers with technical skills (most SDETs) |
| Levels | System, acceptance (also integration) | Unit, some integration | Integration, system |
| Techniques | EP, BVA, decision table, state transition, use case | Statement, branch/decision, condition, path coverage | Black box techniques guided by internal knowledge; DB checks, log checks |
| Example | Enter amount ₹0, ₹1, ₹1,00,001 and observe messages | Make sure both branches of `if (amount > dailyLimit)` execute | After a transfer via UI, query the `transactions` table to confirm the status and the audit record |

### White box coverage — the basics you must know

Consider this function from the leave portal:

```ts
export function leaveDeduction(days: number, isHalfDay: boolean): number {
  let deduction = days;
  if (isHalfDay) {
    deduction = days - 0.5;
  }
  return deduction;
}
```

| Coverage | Definition | Minimum tests here |
|---|---|---|
| Statement coverage | Every statement executed at least once | 1 test: `isHalfDay = true` executes every line |
| Branch (decision) coverage | Every decision outcome (true and false) executed | 2 tests: `true` and `false` |
| Condition coverage | Every boolean sub-condition evaluated true and false | Same as branch here (single condition) |
| Path coverage | Every possible path through the code | 2 paths here; grows exponentially with more decisions |

> [!OUTPUT] With inputs `(3, true)` and `(3, false)` the function returns `2.5` and `3`. One test gives 100% statement coverage, but only both give 100% branch coverage — this is why **100% branch coverage implies 100% statement coverage, but not the other way round**.

> [!INTERVIEW] "As an SDET I mostly do grey box testing: I design tests from requirements, but I use my knowledge of APIs, database tables and logs to set up data, verify back-end effects and debug failures faster."

## Functional vs non-functional testing

| Aspect | Functional | Non-functional |
|---|---|---|
| Question | **What** does the system do? | **How well** does it do it? |
| Based on | Functional requirements, user stories | NFRs: performance, security, usability, SLAs |
| Example | "Transfer of ₹5,000 debits sender and credits beneficiary" | "Transfer confirms within 3 seconds for 2,000 concurrent users" |
| Result | Mostly pass/fail against expected output | Often measured against thresholds (ms, %, score) |
| Tools (examples) | Manual, Playwright, Postman | JMeter, k6, Lighthouse, axe, OWASP ZAP, BrowserStack |
| When | Every sprint/story | Often planned per release or as dedicated cycles, ideally also continuously |

Functional testing types include unit, integration, system, smoke, sanity, regression, UAT — any test that verifies behaviour. Non-functional types are below.

### Performance testing family

**Performance testing** is the umbrella term for checking speed, scalability and stability under workload.

| Type | Goal | How | Example (e-commerce flash sale) |
|---|---|---|---|
| **Load** testing | Behaviour under *expected* load | Ramp to expected peak users and hold | 10,000 concurrent users browsing and 500 checkouts/minute; p95 page time < 2 s |
| **Stress** testing | Find the *breaking point* and how it fails/recovers | Increase load beyond capacity | Push to 40,000 users; does it degrade gracefully ("try again" page) or crash and lose orders? |
| **Spike** testing | Sudden jumps in load | Jump from 1,000 to 20,000 users in a minute | Sale starts at 12:00 sharp |
| **Endurance / soak** testing | Stability over long time | Normal load for 8–24 hours | Memory leak makes the server slow after 6 hours |
| **Volume** testing | Large *data* volumes | Large DB / file sizes | Order history with 5 million rows; export of 100,000 orders |
| **Scalability** testing | Does adding resources increase capacity? | Increase load and servers | Doubling pods should nearly double throughput |

Key metrics: **response time** (average and percentiles like p90/p95/p99), **throughput** (requests or transactions per second), **error rate**, **concurrent users**, and server resources (CPU, memory, DB connections).

> [!WARNING] Do not report only the average response time. An average of 1.2 s can hide that 5% of users wait 9 s. Percentiles (p95, p99) show the real user experience.

### Security testing

Checks that data and functions are protected from threats. Core concepts: **confidentiality, integrity, availability (CIA)**, plus authentication, authorisation and non-repudiation.

| Check | Example |
|---|---|
| Authentication | Account locks after 5 wrong passwords; password not stored in plain text |
| Authorisation / access control | Employee cannot open `/hr/payslips/1043` belonging to another employee (IDOR) |
| Input validation | SQL injection `' OR '1'='1` in login, XSS `<script>` in product review |
| Session management | Session expires after inactivity; logout invalidates the session; cookie flags (HttpOnly, Secure) |
| Sensitive data | Card number masked; no PII in URLs or logs; HTTPS everywhere |
| Business logic | Applying the same coupon twice by sending two requests at once |

Types: vulnerability scanning (tools), penetration testing (ethical hacking by specialists), security code review, risk assessment. The OWASP Top 10 is the common reference list. As a functional tester you are expected to catch the basics: access control, validation, session handling, data exposure.

### Usability testing

Checks how easily real users can learn and use the product: **effectiveness** (can they finish the task?), **efficiency** (how fast?), **satisfaction**. Methods: observing users with tasks ("order a veg biryani for tomorrow's lunch"), A/B tests, heuristic evaluation (e.g. Nielsen's heuristics: visible system status, error prevention, consistency). Example issue: the "Apply coupon" field is hidden below the fold on mobile, so users abandon checkout.

### Compatibility testing

Checks that the application works across environments:

| Dimension | Examples |
|---|---|
| Browsers | Chrome, Edge, Firefox, Safari (desktop and iOS) |
| Operating systems | Windows, macOS, Android, iOS versions |
| Devices / screen sizes | Phones, tablets, desktops, responsive breakpoints |
| Networks | 4G, slow 3G, offline/online switching |
| Backward / forward | New app version with old API; old app version with new API |

Use analytics to choose the matrix ("85% of our users are Chrome Android and Safari iOS") rather than testing every combination.

### Accessibility testing

Checks that people with disabilities can use the product — visual, hearing, motor, cognitive. The reference standard is **WCAG** (levels A, AA, AAA; most organisations target **AA**). Many countries make it a legal requirement.

| Check | Example |
|---|---|
| Keyboard only | Can you complete checkout with Tab/Enter/Space only? Is focus visible? |
| Screen reader | Images have meaningful `alt`; buttons have accessible names; form fields have labels |
| Colour contrast | Text contrast at least 4.5:1 for normal text (AA) |
| Not colour alone | Error shown with text and icon, not just a red border |
| Zoom / resize | Page usable at 200% zoom |
| Timing | Session timeout warns and allows extension |

Tools: axe, Lighthouse, WAVE, NVDA/VoiceOver screen readers. Automated tools catch only part of the issues — manual keyboard and screen reader checks are essential.

### Localization and internationalization

| Term | Meaning | Example checks |
|---|---|---|
| **Internationalization (i18n)** | Designing the product so it *can* support many languages/regions without code changes | Text not hard-coded; UTF-8 everywhere; layouts handle longer text; RTL support possible |
| **Localization (l10n)** | Adapting the product for a *specific* locale | Hindi/Arabic translation correct; date `29/12/2026` vs `12/29/2026`; currency ₹ vs $; number format `1,00,000` (India) vs `100,000`; local address formats; RTL layout for Arabic |

Typical bugs: truncated German labels (longer words), untranslated error messages, wrong currency symbol on invoices, sorting by locale rules.

### Other non-functional types worth naming

| Type | One line |
|---|---|
| Reliability | Runs without failure for a given time (MTBF) |
| Recovery | Recovers after crash, network loss, server restart (no lost orders) |
| Failover | Traffic moves to a backup server automatically |
| Installation | Install, upgrade, uninstall (mobile/desktop apps) |
| Maintainability | Ease of modifying and testing the code |
| Compliance | Meets standards and regulations (PCI-DSS for cards, GDPR) |

## Interview questions: levels, methods and types

### Beginner

#### Q1. What are the levels of testing?

Unit (smallest components, by developers), integration (interfaces between modules and systems), system (the full application against requirements, by testers) and acceptance (business/users decide if it is fit for release — UAT, alpha, beta).

#### Q2. What is the difference between black box and white box testing?

Black box tests behaviour from the outside using requirements, without knowledge of code — e.g. testing the login page with valid/invalid credentials. White box tests the internal logic using knowledge of the code — e.g. making sure every branch of the password-validation function executes. Black box is mostly done by testers at system level; white box mostly by developers at unit level.

#### Q3. What is grey box testing?

A mix: the tester has partial knowledge of internals (architecture, APIs, database schema, logs) and uses it to design and verify black box tests. Example: after placing an order in the UI, I check the `orders` table for the correct status and amount.

#### Q4. Functional vs non-functional testing?

Functional testing checks *what* the system does against functional requirements (a coupon gives 10% off). Non-functional testing checks *how well* it does it — performance, security, usability, compatibility, accessibility (the checkout page loads in under 2 seconds for 5,000 users).

#### Q5. What is UAT?

User acceptance testing: the final level where real business users or the client validate that the system supports their actual workflows and is ready to go live. It is done in a UAT environment with realistic data, and its sign-off is usually a release gate.

### Intermediate

#### Q6. Explain stubs and drivers.

Both are temporary dummy modules used in integration testing when real modules are not ready. A stub replaces a *called* lower-level module (used in top-down), e.g. a fake payment service returning success. A driver replaces a *calling* higher-level module (used in bottom-up), e.g. a script that calls the payment API with inputs because the checkout UI is not built yet.

#### Q7. Compare top-down, bottom-up, big bang and sandwich integration.

Big bang integrates everything at once — simple but hard to locate failures. Top-down starts with the top modules and uses stubs, giving an early skeleton of the user flow. Bottom-up starts with low-level modules using drivers, testing critical logic early but showing a full flow only late. Sandwich combines both, meeting in the middle — good for large layered systems but more coordination.

#### Q8. Difference between alpha and beta testing?

Alpha is done by internal users at the developer's site in a controlled environment before release. Beta is done by a limited group of real external users in their own environment, giving feedback on real-world usage, devices and networks before the general release.

#### Q9. Load vs stress testing?

Load testing checks behaviour at the *expected* load (normal and peak) against agreed targets. Stress testing pushes *beyond* capacity to find the breaking point and see whether the system fails gracefully and recovers. Load answers "do we meet the SLA on sale day?"; stress answers "what happens if double the users come?"

#### Q10. Difference between system testing and system integration testing?

System testing tests the complete application against its requirements. System integration testing (SIT) focuses on the interactions between our system and other systems — payment gateway, ERP, SMS provider — verifying data flow and error handling across those boundaries.

### Advanced

#### Q11. Statement vs branch coverage — which is stronger?

Branch coverage is stronger. Statement coverage only requires each line to run once; an `if` without an `else` can be fully covered by the true case alone. Branch coverage requires both true and false outcomes of every decision, so 100% branch implies 100% statement coverage, but not vice versa.

#### Q12. Is integration testing white box or black box?

It can be either. Component integration testing by developers often uses knowledge of the code (white/grey box). API-level integration testing by testers is typically grey box — we know the contracts and data flow but test via inputs and outputs. The level and the method are independent dimensions.

#### Q13. How do you decide the browser/device matrix for compatibility testing?

Use production analytics (top browsers/OS/devices by traffic and revenue), business commitments (supported browsers list), and risk (Safari often has rendering differences). Test fully on the top combinations, smoke on the long tail, and use cloud device farms for coverage. Revisit the matrix every quarter as usage changes.

#### Q14. Which performance metrics do you report and why percentiles?

Response time (average, p90, p95, p99), throughput, error rate, concurrent users and resource utilisation. Percentiles matter because averages hide slow outliers — p95 = 3 s means 5% of users wait more than 3 s, which an average of 1 s would never show.

### Scenario-based

#### Q15. The payment module is not ready, but the order module is. How do you test the order module?

Use a stub (or mock server) for the payment service that returns configurable responses: success, failure, timeout. This lets me test order creation, status updates and error handling now. When the real payment sandbox arrives, I run integration tests against it, focusing on the contract and failure paths.

#### Q16. You have one day before release and no performance test was done. What do you do?

Raise it as a risk immediately with data: expected traffic, critical pages. In one day I can run a focused load test on the 2–3 most critical transactions (login, search, checkout) at expected peak using an existing tool, check server metrics, and compare with the previous release's baseline. I report the results and residual risk so the business can decide, and recommend monitoring and a rollback plan for the release.

#### Q17. Users in the Middle East say the app layout looks broken. What type of testing was missed?

Localization (and internationalization) testing — specifically right-to-left layout for Arabic, translated text length, date and number formats. I would add an RTL locale to the compatibility/localization matrix and check key flows with pseudo-localization (long, accented strings) to catch layout issues early.

### Tricky

#### Q18. Is UAT a type of black box testing?

Yes — users test from the outside based on their business workflows without knowledge of the code. But UAT's purpose is validation and acceptance, not defect hunting, which is what distinguishes it from system testing.

#### Q19. Can non-functional testing be done manually?

Some of it, yes: usability, accessibility (keyboard, screen reader), basic security checks (access control, session behaviour), compatibility. Load, stress and endurance testing need tools because you cannot generate thousands of concurrent users by hand.

#### Q20. Is accessibility functional or non-functional?

It is classified as non-functional (a usability characteristic), but in practice many accessibility requirements are pass/fail checks (a button must have an accessible name) and are often written into the acceptance criteria of stories, making them part of everyday functional testing.

### Frequently asked

#### Q21. Which levels of testing have you performed?

Typical answer for a 3-year tester: "System testing and regression of web features, API-level integration tests, support for UAT — preparing data and triaging feedback — and smoke tests after production deployments. I also review developers' unit tests for business rules when a defect leaks."

#### Q22. What is end-to-end testing — is it the same as system testing?

Not exactly. System testing covers the whole application against requirements; end-to-end testing validates a complete business flow across all systems involved, including external ones — e.g. order placed in app, payment gateway, warehouse system, courier tracking, invoice email. E2E is covered in the next chapter.

> [!FOLLOWUP] Follow-ups: "What is a mock vs a stub?" (a stub returns canned answers; a mock also verifies how it was called) · "What is OAT?" · "What is the difference between i18n and l10n?" · "What is the WCAG level your project targets?"
