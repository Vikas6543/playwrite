# Testing Foundations

Every automation interview, even for a senior SDET role, opens with "fundamentals". Interviewers want to know that you understand *why* we test before they trust you to decide *what* to automate. An automation engineer who cannot explain the difference between a defect and a failure, or between verification and validation, usually writes automation that checks the wrong things very fast.

This guide is written for a tester with around three years of experience. You have probably executed hundreds of test cases and logged many bugs. The goal here is to turn that experience into crisp, structured answers that sound senior.

> [!NOTE] How to use this guide: read the concept sections once, then use the question banks at the end of each chapter for revision. Every question has an answer you can speak in 30–90 seconds.

## What is software testing

**Software testing** is the process of evaluating a software product to find differences between the *expected* behaviour (from requirements, user expectations, standards) and the *actual* behaviour, and to provide information about quality so that people can make decisions.

Notice the last part: *so that people can make decisions*. Testing is an information service. A test report tells the product owner "the checkout works for cards and UPI but fails for wallets with saved addresses" — the business then decides whether to release.

Testing includes two kinds of activity:

| Activity | What happens | Examples |
|---|---|---|
| Static testing | Examine work products **without executing** code | Reviewing requirements, reviewing a test plan, code review, static analysis (lint) |
| Dynamic testing | **Execute** the software and observe behaviour | Running a login test case, running a load test, exploratory session |

### Why testing is needed

1. **Software is written by humans, and humans make mistakes.** A developer misreads "transfer limit is ₹1,00,000 per day" as "per transaction".
2. **Failures are expensive.** A pricing bug on an e-commerce site during a sale can cost lakhs in minutes. A banking transfer bug can cause regulatory penalties.
3. **Reputation and trust.** Users uninstall a food delivery app after two failed orders; they rarely come back.
4. **Legal and compliance needs.** Banking, healthcare and insurance apps must prove they were tested (audit trails, traceability).
5. **Confidence for release.** Testing gives evidence that the product is good enough to ship.
6. **Cost of late defects.** The later a defect is found, the more it costs to fix.

```mermaid
flowchart LR
  R["Requirements: cost x1"] --> D["Design: x5"] --> C["Coding: x10"] --> T["System test: x20"] --> P["Production: x100"]
```

> [!INTERVIEW] "Testing is not about proving the software works. It is about finding information about quality and risk early, when fixing is cheap, so the team can decide confidently whether to release."

### Objectives of testing

- Find defects before users do.
- Prevent defects (by reviewing requirements and designs early).
- Verify requirements are implemented and validate that users' needs are met.
- Reduce the level of risk to an acceptable level.
- Provide information for decisions (release / no release).
- Comply with contractual, legal or regulatory requirements.

### Where testing happens

Testing is not a phase that starts after coding. In a modern team testing happens:

- **During refinement** — the tester questions acceptance criteria ("what happens if the leave balance is negative?").
- **During development** — developers write unit tests; testers prepare test data and scenarios.
- **During the sprint** — functional, integration and exploratory testing of each story.
- **Before release** — regression, UAT, performance checks.
- **In production** — monitoring, smoke checks after deploy, analysing customer-reported issues.

## Error, defect, bug and failure

These four words are used loosely in daily work, but interviewers love the precise chain.

| Term | Meaning | Who/where | Example (banking transfer) |
|---|---|---|---|
| Error (mistake) | A human action that produces an incorrect result | Developer, BA, designer | Developer uses `>` instead of `>=` when checking the daily limit |
| Defect (fault) | The flaw in the work product (code, requirement, design) caused by the error | Inside the code/document | The code line `if (amount > limit)` |
| Bug | Informal name for a defect, usually once a tester finds and reports it | Bug tracker (Jira) | JIRA BANK-412: "Transfer of exactly ₹1,00,000 is allowed when limit reached" |
| Failure | The observable deviation of the system from expected behaviour when the defect is executed | Runtime, seen by users/testers | User transfers ₹1,00,000 twice in one day and the second transfer succeeds |

```mermaid
flowchart LR
  E["Error - human mistake"] --> D["Defect - flaw in code or document"]
  D -->|"executed under right conditions"| F["Failure - wrong behaviour seen"]
  D -.->|"reported by tester"| B["Bug - logged defect"]
```

Important nuances:

- **Not every defect causes a failure.** A defect in code that is never executed (dead feature, rare path) does not fail. A defect in the leap-year logic fails only on 29 February.
- **Failures can also come from the environment**, not from defects: a full disk, a network outage, radiation flipping a bit. These are failures without a code defect.
- **Root cause** is the underlying reason for the error — e.g. ambiguous requirement, time pressure, lack of domain knowledge.
- Some organisations add **"issue"** (anything raised, not yet confirmed as a defect) and **"incident"** (an event in production that needs investigation).

> [!TIP] Short form to say in an interview: "A person makes an **error**, which introduces a **defect** in the code; when that code runs it may cause a **failure**; when testers find and log it, we call it a **bug**."

## Verification vs validation

| Aspect | Verification | Validation |
|---|---|---|
| Question | "Are we building the product **right**?" | "Are we building the **right** product?" |
| Checks against | Specifications, design, standards | Actual user needs and intended use |
| Type | Mostly static (reviews, walkthroughs, inspections) | Mostly dynamic (executing the software) |
| When | Throughout development, before code runs | After a working build exists, up to UAT |
| Who | QA, peers, developers, BAs | Testers, end users, business |
| Finds | Defects in documents/design early | Gaps between product and real needs |
| Example (HR leave portal) | Review: does the SRS say half-day leave is allowed? Does the design cover it? | Users actually try to apply half-day leave and find the calendar does not allow selecting a half day |

A classic interview twist: "Can a product pass verification and fail validation?" — Yes. The team built exactly what the specification said (verification passes), but the specification itself misunderstood the user (validation fails). Example: the food delivery spec said "show delivery time in minutes"; users actually wanted a live map. The feature matches spec, but users are unhappy.

The **V-model** (next chapter) shows verification activities on the left side and validation activities on the right side.

## QA vs QC vs testing

| Aspect | Quality Assurance (QA) | Quality Control (QC) | Testing |
|---|---|---|---|
| Focus | **Process** — prevent defects | **Product** — detect defects | Activity within QC — execute and evaluate |
| Orientation | Proactive | Reactive | Reactive (but can be early) |
| Examples | Defining review checklists, coding standards, test process, audits, training, retrospectives | Inspections, test execution, defect tracking, sign-offs | Running test cases, exploratory sessions, automation runs |
| Responsibility | Whole team, management | QC/testing team | Testers, developers |
| Question asked | "Is our way of working good enough to produce quality?" | "Does this build meet quality standards?" | "Does this feature behave as expected?" |

Relationship: **Testing ⊂ QC ⊂ QA** (quality management). In industry, job titles like "QA Engineer" usually mean tester — explain that you understand the textbook difference while acknowledging real-world usage.

> [!INTERVIEW] "QA is process-oriented and preventive — for example introducing a Definition of Done that includes code review and unit tests. QC is product-oriented and detective — for example executing regression before release. Testing is the main QC activity."

## The seven testing principles

These come from ISTQB and are asked in almost every fresher-to-mid level interview. The key to a strong answer is a real example for each.

### 1. Testing shows the presence of defects, not their absence

Testing can prove that defects exist; it can never prove that there are none. Even if all 500 test cases pass, the login page may still break for a username with an apostrophe (O'Brien).

*Real example:* A payment page passed full regression, yet failed in production for cards issued by one bank because of a 3-D Secure redirect variant nobody tested.

### 2. Exhaustive testing is impossible

Testing every input combination is not feasible. An amount field accepting 0.01 to 1,00,000.00 has 10 million valid values alone; combine that with 20 beneficiaries, 3 transfer modes and 5 browsers and the number explodes. Instead we use **risk-based prioritisation** and **test design techniques** (equivalence partitioning, boundary value analysis, pairwise).

### 3. Early testing saves time and money (shift-left)

Defects found in requirements are cheapest to fix. Reviewing a user story and asking "what if the coupon expires while the user is on the payment page?" costs five minutes; finding that bug in production costs a hotfix, a rollback and angry customers.

### 4. Defects cluster together

A small number of modules usually contain most defects (Pareto: ~80% of defects in ~20% of modules). In an e-commerce app, the checkout/payment and promotions engine typically have far more defects than the "About us" page. Use defect history to focus regression and exploratory effort.

### 5. Beware of the pesticide paradox

Running the same tests repeatedly stops finding new defects — just as insects become resistant to the same pesticide. Review and update test cases, add new data, rotate exploratory charters. For automation: a 2-year-old regression suite that is always green may simply not be testing the new risk areas.

### 6. Testing is context dependent

Testing a banking app (security, accuracy, compliance, audit) is different from testing a casual mobile game (usability, performance on low-end devices) or a medical device (safety, formal documentation). Agile startup vs regulated waterfall project also changes the approach.

### 7. Absence-of-errors fallacy

Finding and fixing many defects does not help if the system is unusable or does not meet user needs. A leave portal can be bug-free but useless if managers cannot approve leave from mobile, which is how they actually work.

| # | Principle | One-line example |
|---|---|---|
| 1 | Presence of defects | 500 passed tests, still a bug for names with apostrophes |
| 2 | Exhaustive testing impossible | Amount field x beneficiaries x browsers — use EP/BVA |
| 3 | Early testing | Question the story in refinement, not after release |
| 4 | Defect clustering | Checkout and promotions have most bugs |
| 5 | Pesticide paradox | Same regression set stops finding bugs — refresh it |
| 6 | Context dependent | Banking vs game vs medical |
| 7 | Absence-of-errors fallacy | Bug-free portal managers cannot use on phone |

> [!TIP] Memory hook: **"P-E-E-D-P-C-A"** — Presence, Exhaustive, Early, Defect clustering, Pesticide, Context, Absence. Or simply group them: *what testing can't do* (1, 2, 7), *where to focus* (3, 4), *how to keep it fresh* (5, 6).

## Key quality attributes

When someone says "quality", they mean more than "no bugs". ISO 25010 lists quality characteristics. You do not need to memorise the standard, but you should name these:

| Characteristic | Meaning | Example check |
|---|---|---|
| Functional suitability | Does it do the right things correctly? | Fund transfer debits and credits the right accounts |
| Performance efficiency | Speed, resource use, capacity | Search returns in under 2 seconds with 5,000 users |
| Compatibility | Works with other systems/browsers | Works on Chrome, Safari, Firefox; integrates with payment gateway |
| Usability | Easy to learn and use; accessible | A first-time user places an order in under 3 minutes |
| Reliability | Available, fault tolerant, recoverable | App recovers after payment gateway timeout |
| Security | Confidentiality, integrity, authentication | User A cannot see User B's payslip by changing an ID in URL |
| Maintainability | Easy to change, test | Modular code, good logs |
| Portability | Installable, adaptable to environments | Works on Android 11–15 |

## Interview questions: foundations

### Beginner

#### Q1. What is software testing?

Software testing is the process of evaluating a system to find differences between expected and actual behaviour and to give stakeholders information about quality and risk. It includes static activities (reviews of requirements and code) and dynamic activities (executing the application). Its purpose is not only to find bugs but to build confidence and support release decisions.

#### Q2. Why is testing necessary?

Because humans make mistakes, and defects in production are expensive — financially (lost sales, penalties), reputationally (users leave) and sometimes physically (safety-critical systems). Testing finds defects early when they are cheap to fix, verifies requirements, reduces risk and provides evidence for compliance and release decisions.

#### Q3. Explain error, defect, bug and failure.

An **error** is a human mistake, such as a developer misunderstanding a requirement. It introduces a **defect** (fault) in the code or document. When the defective code executes under certain conditions it produces a **failure** — the visible wrong behaviour. **Bug** is the informal term for a defect, usually once it has been reported. Example: developer writes `>` instead of `>=` (error), the limit check code is wrong (defect), a user transfers above the daily limit (failure), and I log BANK-412 (bug).

#### Q4. What is the difference between verification and validation?

Verification asks "are we building the product right?" — checking work products against specifications, mostly with static techniques like reviews. Validation asks "are we building the right product?" — checking the running software against real user needs, mostly by executing it, ending with UAT. A product can pass verification but fail validation if the spec was wrong.

#### Q5. What is the difference between QA and QC?

QA is process-oriented and preventive: defining standards, review processes, Definition of Done, audits. QC is product-oriented and detective: inspecting and testing the actual build to find defects. Testing is the main QC activity. In job titles "QA" often just means tester.

#### Q6. List the seven testing principles.

(1) Testing shows presence of defects, not absence. (2) Exhaustive testing is impossible. (3) Early testing saves time and money. (4) Defects cluster together. (5) Pesticide paradox. (6) Testing is context dependent. (7) Absence-of-errors fallacy.

#### Q7. What is static testing?

Testing without executing the code: reviewing requirements, designs, test cases, code reviews and static analysis tools. It finds defects such as ambiguous requirements, missing acceptance criteria or unreachable code very early.

### Intermediate

#### Q8. Can a defect exist without causing a failure? Give an example.

Yes. A defect causes a failure only when the faulty code is executed with the specific conditions that trigger it. Example: a date calculation that mishandles 29 February will not fail until a leap-day leave application is submitted. Similarly, a defect in an admin-only report never used in production stays latent.

#### Q9. Can there be a failure without a defect?

Yes — environmental conditions can cause failures: server out of disk space, network loss, expired SSL certificate, misconfiguration, third-party outage. These are failures, but the root cause is not a code defect. Good bug triage separates "code defect" from "environment/config issue".

#### Q10. Explain the pesticide paradox and how you handle it.

If the same tests are repeated, they stop finding new defects because the code has been "hardened" against them. I handle it by reviewing test cases every release, adding new cases for new risks and production incidents, varying test data, doing exploratory sessions with fresh charters, and using defect analytics to find untested areas. In automation, I review coverage against recent bugs and add tests where leakage happened.

#### Q11. How do you use defect clustering in your daily work?

I look at defect history per module (Jira filters by component). Modules with high defect density — for us, checkout and promotions — get more regression cases, more exploratory time and earlier testing of every change. When a story touches those modules I raise its risk level during planning.

#### Q12. What does "testing is context dependent" mean in practice?

The approach depends on domain, risk, regulation, technology and lifecycle. In a banking project I spent more time on security, data accuracy, audit logs and formal documentation. In a food delivery startup we focused on fast exploratory testing, mobile compatibility and performance during peak lunch hours, with light documentation.

### Advanced

#### Q13. If exhaustive testing is impossible, how do you decide when to stop testing?

Using exit criteria agreed in the test plan: required coverage of requirements/risks achieved, all critical and high defects fixed or accepted, pass rate above the threshold (e.g. 95%), no open blockers, and residual risk accepted by stakeholders. Also time/budget constraints — at deadline, we present the remaining risk and let the business decide. Testing stops when the information it would provide is no longer worth the cost.

#### Q14. How does the absence-of-errors fallacy relate to validation?

It is the reason validation exists. Verification can show that a product matches its spec with zero known defects, but if the spec misses what users really need, the product still fails. Involving users early (demos, beta, UAT), usability testing and checking acceptance criteria against business goals protect against this fallacy.

#### Q15. Is testing a QA activity or a QC activity?

Testing execution is QC because it inspects the product. But testers also do QA-like work: improving the test process, proposing review checklists, introducing entry criteria, conducting retrospectives on leaked defects. A mature tester contributes to both.

### Scenario-based

#### Q16. Your manager says: "All test cases passed, so the product has no bugs." How do you respond?

Politely explain principle 1: testing shows the presence of defects, not their absence. All tests passing means that the scenarios we covered work with the data we used. I would describe the coverage (which requirements and risks were tested), what was not tested (e.g. older iOS versions, a third-party wallet) and the residual risk, so the release decision is informed.

#### Q17. A feature passed all system tests, but users complain it is hard to use. What happened?

This is the absence-of-errors fallacy and a validation gap. The product meets specifications but not user needs. I would suggest usability testing with real users, reviewing the acceptance criteria with the product owner, and adding UX-related acceptance criteria (e.g. "a manager can approve leave in two taps from mobile") to future stories.

#### Q18. You joined a project where the regression suite is always green but production bugs keep coming. What do you do?

Classic pesticide paradox plus coverage gap. I would analyse the last few months of production defects, map them to modules and to existing tests, identify missing scenarios, update and add tests, retire obsolete ones, introduce exploratory sessions on high-risk areas, and review whether test data and environments resemble production.

### Tricky

#### Q19. Is a bug and a defect the same thing?

Practically yes — both mean a flaw. Some teams use "defect" for a confirmed flaw against requirements and "bug" as the informal term. Others distinguish "defect" (found in testing) from "incident" (found in production). Mention the standard chain and say you follow the team's terminology.

#### Q20. Is 100% test coverage the same as bug-free software?

No. Coverage measures what was exercised, not whether it was checked correctly or whether all conditions were considered. 100% statement coverage can miss boundary values, missing requirements, integration issues and usability problems.

#### Q21. Does early testing mean testers should start writing test cases before requirements are final?

Early testing means getting involved early — reviewing requirements, asking questions, identifying risks, designing high-level scenarios. Writing detailed step-level test cases on unstable requirements wastes effort. Start with scenarios and refine to cases once requirements stabilise.

### Frequently asked

#### Q22. What is the difference between a defect and an enhancement?

A defect is a deviation from documented or reasonably expected behaviour. An enhancement (change request) is new or changed behaviour that was never specified. If the spec says "export to PDF" and Excel export is missing, that is an enhancement; if PDF export produces a blank file, that is a defect.

#### Q23. What is the role of a tester in a team?

Provide information about quality: understand requirements, identify risks, design and execute tests, report defects clearly, verify fixes, contribute to automation, and advocate for the user. In Agile teams, the tester also helps define acceptance criteria and shares quality ownership with developers.

#### Q24. What qualities make a good tester?

Curiosity, attention to detail, a user mindset, domain knowledge, clear communication (bug reports, status), the ability to prioritise by risk, technical skills (SQL, API, automation), and a constructive relationship with developers.

> [!FOLLOWUP] Likely follow-ups: "Give an example where you found a bug through requirement review." · "How do you convince a developer that an issue is a bug?" · "What is root cause analysis?" (Identify why the error happened — e.g. 5-whys — so the process can prevent recurrence.)
