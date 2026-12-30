# Defect Management

Finding a bug is half the job. The other half is **communicating it so it gets fixed**, and tracking it until it's closed. This chapter covers the defect lifecycle, severity vs priority, writing bug reports and the Jira workflow.

## Defect lifecycle

```mermaid
stateDiagram-v2
  [*] --> New: Tester logs defect
  New --> Assigned: Lead triages
  New --> Rejected: Not a bug / invalid
  New --> Duplicate: Already reported
  New --> Deferred: Fix in later release
  Assigned --> Open: Developer starts
  Open --> Fixed: Code change done
  Open --> Rejected: Works as designed
  Fixed --> ReadyForRetest: Deployed to QA
  ReadyForRetest --> Closed: Retest passes
  ReadyForRetest --> Reopened: Retest fails
  Reopened --> Assigned
  Deferred --> Assigned: Picked in later sprint
  Closed --> [*]
```

| State | Meaning | Who moves it |
|-------|---------|--------------|
| New | Logged, not yet reviewed | Tester |
| Assigned | Triaged and given to a developer | QA lead / dev lead / triage meeting |
| Open / In progress | The developer is analysing or fixing | Developer |
| Fixed / Resolved | Code fix committed | Developer |
| Ready for retest | Fix deployed to the test environment | Developer / DevOps |
| Retest / Verified | The tester is confirming | Tester |
| Closed | Fix confirmed | Tester |
| Reopened | The fix failed or the issue reappeared | Tester |
| Rejected / Not a bug | Behaviour is as designed, or can't be reproduced | Developer / PO (with justification) |
| Duplicate | Same as an existing defect (link it) | Lead / developer |
| Deferred / Postponed | Valid, but the fix is planned later (low priority, release pressure) | PO / triage |
| Cannot reproduce | The developer can't reproduce it with the given info | Developer → tester adds details |

> [!TIP] Workflows differ per company and per Jira configuration. In an interview, describe the general flow above and say "in my project the Jira workflow was: To Do → In Progress → Code Review → Ready for QA → QA Done / Reopened." That sounds real.

### Defect triage

A triage meeting (often daily during a release) reviews new defects with the QA lead, dev lead and product owner. It validates each defect, removes duplicates, assigns severity, priority and an owner, and decides whether it is fixed now or deferred.

## Severity vs priority

- **Severity:** the *impact* of the defect on the system or user. It is technical and usually set by the tester.
- **Priority:** the *urgency* of the fix. It is a business decision, usually set by the PO, manager or lead.

| Severity level | Meaning | Example |
|----------------|---------|---------|
| Critical / Blocker | System crash, data loss, security breach, core flow blocked, no workaround | Checkout throws a 500 error for all users |
| High / Major | Major feature broken, a workaround may exist | Coupons don't apply; users can pay full price |
| Medium | Feature partially wrong, minor functional impact | Sorting by price ignores the discounted price |
| Low / Minor / Trivial | Cosmetic, typos, alignment | Footer copyright says 2023 |

| Priority | Meaning |
|----------|---------|
| P1 / Urgent | Fix immediately (hotfix or the current build) |
| P2 / High | Fix in the current sprint or release |
| P3 / Medium | Fix when possible, in the next release |
| P4 / Low | Fix if time permits, backlog |

### The classic 2×2 combinations

| | **High priority** | **Low priority** |
|---|---|---|
| **High severity** | The payment gateway fails for all cards on a live site. The app crashes on login. | The app crashes when a user enters 10,000 characters in the "middle name" field of a rarely used admin report (rare, with a workaround) |
| **Low severity** | The company logo is wrong or misspelled on the home page before a big marketing launch. The brand name is misspelled in the checkout header. | A typo in the "Terms of use" page footer. A 2px misalignment of an icon on the settings page |

> [!INTERVIEW] This is one of the most frequently asked manual testing questions. Always give the two "unusual" quadrants with examples: **high severity + low priority** (a crash in a rarely used feature) and **low severity + high priority** (a logo or brand typo on the home page). Explain that the tester sets severity based on impact, and the business sets priority based on urgency.

## Writing a great bug report

### Bug report template

| Field | Content |
|-------|---------|
| ID | Auto-generated (BUG-512) |
| Title / summary | **[Module] What is wrong + where/when**, short and searchable |
| Environment | Build/version, environment URL, browser + version, OS, device, user role |
| Preconditions | Account state, data setup |
| Steps to reproduce | Numbered, minimal, exact data |
| Expected result | What should happen (refer to the requirement or story) |
| Actual result | What actually happens, including the exact error message |
| Severity / priority | As per definitions |
| Frequency | Always / intermittent (e.g. 3 of 10 attempts) |
| Attachments | Screenshot, video, console log, network HAR, server log ID, Playwright trace |
| Linked items | Story, test case, related defects |
| Additional notes | Workarounds, first seen in build X, regression from version Y |

### Bad vs good bug report

**Bad:**

```text
Title: Checkout not working
Description: I tried to checkout and it failed. Please fix ASAP.
```

Problems: no steps, no environment, no data, no expected/actual result, no evidence. The developer will mark it "Cannot reproduce".

**Good:**

```text
Title: [Checkout] Order fails with "Payment declined" for Visa cards when a coupon is applied

Environment: QA – build 4.2.0-rc3, https://qa.shopeasy.test
             Chrome 131 / Windows 11, user: qa_member_07 (Member)

Preconditions: Cart has 1 item (SKU TSH-102, ₹999); coupon SAVE10 is active

Steps to reproduce:
 1. Log in as qa_member_07
 2. Open the cart and apply coupon SAVE10 -> total shows ₹899.10
 3. Click Checkout, choose saved Visa card ending 4242
 4. Click "Pay ₹899.10"

Expected: Payment succeeds and the order confirmation page shows an order ID (as per US-218)
Actual:   Error banner "Payment declined (code PG-47)"; no order created.
          Same card works without a coupon. Mastercard 5555... works with the coupon.

Frequency: Always (5/5)
Severity: High   Priority: P1 (coupon campaign starts Friday)
Attachments: video.mp4, console.log, network.har (request /api/pay returns 402
             with amount=899.1 – looks like an amount format issue: 1 decimal place)
First seen: build 4.2.0-rc3 (worked in rc2)
```

> [!TIP] Adding a **probable cause** from the network or console (as above, "amount sent as 899.1 instead of 899.10") turns you from a "bug reporter" into a valued engineer. Do it carefully: state observations, not accusations.

### Bug report best practices

1. **One bug per report.** Don't combine "the logo is broken and the payment fails".
2. **Reproduce before reporting**, ideally twice, and find the minimal steps.
3. **Search for duplicates** first.
4. **Neutral, factual tone.** Write "Order fails…", never "Developer broke…".
5. **Isolate variables:** does it happen in another browser, with another user or with other data? Say so.
6. **Attach evidence**, but no customer data or passwords in screenshots.
7. **Intermittent bugs:** record the frequency, timestamps, and request IDs from logs.

## Common defect categories (root causes)

| Category | Example |
|----------|---------|
| Functional | Wrong calculation, missing validation |
| UI / cosmetic | Overlapping elements, wrong font |
| Usability | Confusing flow, unclear error message |
| Performance | The page takes 12 s to load |
| Security | User A can view user B's order by changing the ID in the URL (IDOR) |
| Compatibility | The date picker doesn't open in Safari |
| Data | Wrong data stored in the database; encoding issues (é shown as Ã©) |
| Integration | The SMS isn't sent because a third-party API changed |
| Configuration / environment | Wrong feature flag, expired certificate |
| Requirement | The spec itself is wrong or missing a case |

**Root cause analysis (RCA)** after major escaped defects uses techniques like the **5 whys** or **fishbone diagrams** to find process gaps (missing test case, unclear story, no code review) and to prevent recurrence.

## Jira workflow basics for testers

| Concept | Meaning |
|---------|---------|
| Project | A product or team space (key, e.g. SHOP) |
| Issue types | Epic, Story, Task, Bug, Sub-task (some teams add Test, Test Execution with Xray/Zephyr) |
| Epic | A large feature, e.g. "BNPL payment" |
| Story | A user-facing requirement with acceptance criteria |
| Sub-task | e.g. "QA: write test cases", "QA: automate" |
| Workflow | Statuses and transitions: To Do → In Progress → In Review → QA → Done |
| Fields | Priority, severity (custom field), components, labels, fix version, sprint, affects version |
| Linking | "is blocked by", "relates to", "duplicates", "is caused by" |
| Fix version | The release where the fix ships |
| JQL | A query language for filters and dashboards |

Useful JQL for testers:

```sql
project = SHOP AND issuetype = Bug AND status in ("Ready for QA") AND assignee = currentUser()

project = SHOP AND issuetype = Bug AND priority in (Highest, High) AND resolution = Unresolved ORDER BY created DESC

project = SHOP AND issuetype = Bug AND created >= -7d AND labels = regression
```

(JQL isn't SQL, but its syntax is similar, so SQL highlighting is used here.)

## Interview questions: defect management

### Beginner

#### Q1. Explain the defect lifecycle.

New → Assigned → Open → Fixed → Ready for retest → Closed. Alternate paths: Reopened (the retest fails), Rejected (not a bug), Duplicate, Deferred (fix later), Cannot reproduce. Each status has an owner: testers log, retest and close; developers fix; leads or the PO triage.

#### Q2. Difference between severity and priority?

Severity is the technical impact on the system (set by the tester). Priority is the business urgency to fix it (set by the PO or lead). They are independent: a misspelled brand name on the home page is low severity but high priority.

#### Q3. What makes a good bug report?

A clear, searchable title; the environment; minimal reproducible steps with data; expected vs actual results; severity and priority; frequency; and evidence (screenshots, video, logs). It should let a developer reproduce the bug without asking questions.

### Intermediate

#### Q4. Give an example of high severity, low priority.

The app crashes when exporting a report with more than 10 years of data from a legacy admin screen that only one internal user opens once a year, and a workaround exists. The impact (a crash) is severe, but the fix can wait.

#### Q5. Give an example of low severity, high priority.

The company name is misspelled in the home page banner one day before a marketing campaign. It has no functional impact, but it affects the brand image and must be fixed now.

#### Q6. A developer rejects your bug as "works as designed". What do you do?

Re-read the requirement or acceptance criteria. If the spec is unclear or missing, involve the product owner to decide on the expected behaviour, and update the story. If the spec supports my expectation, discuss it calmly with evidence (a requirement reference, a user impact). If the design is confirmed, accept it, and maybe suggest a UX improvement ticket. Never argue in comments for days: escalate to triage.

#### Q7. What do you do when a developer says "cannot reproduce"?

Reproduce it again myself, noting the exact environment, build, data and user. Record a video and attach console, network and server request IDs. Check whether it's data- or environment-specific (my test user, browser, feature flag). If it's intermittent, give the frequency and timestamps. Offer to pair with the developer on my machine.

### Advanced

#### Q8. How do you handle an intermittent (non-reproducible) bug?

Gather evidence each time it happens: timestamps, request IDs, logs, a HAR file, a video or a Playwright trace. Look for patterns: time of day, load, specific data, concurrency, caching. Try to raise the frequency with stress, parallel users or slow networks. Log it with the frequency (for example 2/20) and the investigation done, and keep it open with monitoring rather than closing it.

#### Q9. What is defect leakage and how do you reduce it?

Defects missed by QA and found later (UAT or production). Leakage % = later defects ÷ QA defects × 100. To reduce it: do RCA on each leaked defect, add the missing scenarios to regression, improve requirement reviews, use production-like test data and environments, add exploratory sessions on risky areas, and monitor production.

#### Q10. Should testers set priority?

Testers can *suggest* a priority based on user impact, but final priority is a business decision by the PO or manager, because it depends on release plans, customer commitments and cost. Testers own severity.

### Scenario and tricky

#### Q11. You found a critical bug 1 hour before release. What do you do?

Immediately inform the QA lead and the release owner with a clear impact statement and evidence. Don't just log it and wait. Help assess it: does it affect all users or a subset? Is there a workaround or a feature flag to disable the feature? The go/no-go decision belongs to stakeholders (PO/release manager). My job is to make the risk crystal clear and to quickly retest any fix or rollback.

#### Q12. Can a defect be closed without being fixed?

Yes: as Rejected (not a bug or works as designed), Duplicate, Cannot reproduce (after reasonable effort), or Won't fix (a business decision, e.g. the feature is being retired). Deferred defects stay open for a future release. The resolution field should state the reason.

#### Q13. What is the difference between a bug, a defect, an issue and an incident?

In practice they're often used interchangeably. Formally: a **defect** or **bug** is a flaw in the work product. An **issue** is any problem or question that needs attention (it can be a requirement doubt or an environment problem). An **incident** is an unplanned event in production that disrupts service and is handled by an incident process, which may lead to a defect.

> [!FOLLOWUP] "How many bugs did you find in your last project?" (Give a realistic number and their impact, e.g. "about 120 in 6 months, 8 critical — including a double-charge on payment retries"). "What was the best bug you found?" (Prepare one story: context, how you found it, impact, outcome).
