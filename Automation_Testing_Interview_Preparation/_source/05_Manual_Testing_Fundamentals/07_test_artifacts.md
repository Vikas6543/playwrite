# Test Scenarios, Test Cases, Plans and Metrics

This chapter covers the documents a tester produces and the numbers used to report on testing. Interviewers often ask you to **write test cases live**, so the examples here are complete.

## Test scenario vs test case

| Aspect | Test scenario | Test case |
|--------|---------------|-----------|
| What | A high-level "what to test" statement | Detailed "how to test" steps with data and an expected result |
| Example | "Verify that a user can log in" | Steps 1–5 with username `qa1@test.com`, password `Valid@123`, expected: dashboard shows "Welcome, QA1" |
| Detail | One line | Many fields |
| Derived from | Requirements, user stories | Scenarios |
| Count | Few (tens) | Many (hundreds) |
| Good for | Coverage planning, agile teams, quick reviews | Execution, onboarding, audit, automation |

One scenario yields many test cases. For example, "Verify login" → valid login, invalid password, locked account, empty fields, remember me, case sensitivity of the email, SQL characters, session timeout, and so on.

## Anatomy of a good test case

| Field | Purpose |
|-------|---------|
| Test case ID | Unique reference (TC_LOGIN_001) |
| Title / summary | Clear intent: "Login fails with a wrong password" |
| Module / feature | Login |
| Requirement / story ID | US-102 (for traceability) |
| Preconditions | User `qa1` exists and is active; the browser is on the login page |
| Test data | Email, password |
| Steps | Numbered, one action each |
| Expected result | Observable, specific |
| Actual result | Filled in during execution |
| Status | Pass / Fail / Blocked / Not run |
| Priority | P1–P4 |
| Type | Functional, negative, UI, security… |
| Author / date | For maintenance |

**Qualities of a good test case:** atomic (tests one thing), independent (doesn't rely on another test's leftovers), repeatable, has a specific expected result ("error 'Invalid email or password' appears below the form" rather than "error shown"), traceable to a requirement, and easy to automate later.

## Example: login test cases

| ID | Title | Preconditions | Steps | Test data | Expected result | Priority |
|----|-------|---------------|-------|-----------|-----------------|----------|
| TC_LOGIN_001 | Valid login | Active user exists | 1. Open /login 2. Enter email 3. Enter password 4. Click Login | qa1@test.com / Valid@123 | Redirected to /dashboard, "Welcome, QA1" shown | P1 |
| TC_LOGIN_002 | Wrong password | Active user exists | Same, with a wrong password | qa1@test.com / Wrong@1 | Message "Invalid email or password"; stays on /login; the password field is cleared | P1 |
| TC_LOGIN_003 | Unregistered email | – | Enter an unknown email | nouser@test.com / Valid@123 | Same generic message (no user enumeration) | P1 |
| TC_LOGIN_004 | Empty fields | – | Click Login with both fields empty | – | Required-field messages on both fields; no request sent | P2 |
| TC_LOGIN_005 | Email case-insensitivity | Active user | Enter the email in uppercase | QA1@TEST.COM | Login succeeds | P2 |
| TC_LOGIN_006 | Lockout after 3 failures | Active user | Enter a wrong password 3 times | – | Account locked message; correct password also fails | P1 |
| TC_LOGIN_007 | Password masking | – | Type a password | – | Characters masked; the show icon reveals the text | P3 |
| TC_LOGIN_008 | Enter key submits | – | Fill the fields, press Enter | Valid data | Same as TC_LOGIN_001 | P3 |
| TC_LOGIN_009 | Session after logout | Logged in | Logout, then press browser Back | – | Dashboard not shown; redirected to login | P1 |
| TC_LOGIN_010 | Leading/trailing spaces | Active user | Email with spaces around it | "  qa1@test.com  " | Trimmed, login succeeds (or as per spec) | P3 |

## Example: shopping cart test cases

| ID | Title | Steps (short) | Expected result |
|----|-------|---------------|-----------------|
| TC_CART_001 | Add an item | Open product → Add to cart | Cart badge shows 1; the item appears with the correct price |
| TC_CART_002 | Increase quantity | In cart, set qty 1 → 3 | Line total = 3 × unit price; cart subtotal updated |
| TC_CART_003 | Quantity limit | Set qty to 11 (max 10) | Error "Max 10 per order"; qty stays 10 |
| TC_CART_004 | Remove an item | Click Remove | Item removed; empty-cart message if it was the last item |
| TC_CART_005 | Out of stock | Add an item that goes out of stock before checkout | Cart shows "Out of stock"; checkout blocked for that item |
| TC_CART_006 | Price change | Admin changes the price after the item was added | Cart shows the new price with a notice (as per spec) |
| TC_CART_007 | Persistence | Add an item as a logged-in user, log out, log in on another device | Cart preserved |
| TC_CART_008 | Guest → login merge | Guest adds an item, then logs in to an account that already has items | Carts merged, no duplicates |
| TC_CART_009 | Coupon applied | Apply a valid coupon | Discount line shown; total recalculated with tax |
| TC_CART_010 | Expired coupon | Apply an expired coupon | Message "Coupon expired"; no discount |

## Example: fund transfer test cases (banking)

| ID | Title | Expected result |
|----|-------|-----------------|
| TC_FT_001 | Transfer within the limit to an active beneficiary | Success; balance debited; reference number; SMS and email sent |
| TC_FT_002 | Amount exceeds the balance | Error "Insufficient balance"; no debit |
| TC_FT_003 | Amount = 0 or negative | Validation error |
| TC_FT_004 | Above the per-transaction limit | Error with the limit shown |
| TC_FT_005 | Beneficiary in its 24-hour cooling period | Transfer blocked or capped as per policy |
| TC_FT_006 | Wrong OTP 3 times | Transaction cancelled; possible temporary block |
| TC_FT_007 | OTP expired | Error; resend option |
| TC_FT_008 | Double-click "Confirm" | Only one debit (idempotency) |
| TC_FT_009 | Network drop after the OTP is submitted | Status resolved (success or reversal); no double debit |
| TC_FT_010 | Statement entry | Transaction appears with the correct date, amount and narration |

## Requirement traceability matrix (RTM)

**What:** a table mapping requirements to test cases (and often to defects and execution status).

**Why:**
- proves every requirement is covered (no gaps);
- shows the impact when a requirement changes (which tests to update);
- supports audits (banking, healthcare) and release sign-off.

| Req ID | Requirement | Test cases | Executed | Status | Defects |
|--------|-------------|-----------|----------|--------|---------|
| US-101 | User registration with email verification | TC_REG_001–008 | 8/8 | Pass | – |
| US-102 | Login with lockout after 3 failures | TC_LOGIN_001–010 | 10/10 | Fail | BUG-311 |
| US-103 | Cart quantity max 10 | TC_CART_002, 003 | 2/2 | Pass | – |
| US-104 | Coupon validation | TC_CART_009, 010 | 1/2 | In progress | – |

**Types of traceability:**
- **Forward:** requirement → test cases ("Is every requirement tested?").
- **Backward:** test case → requirement ("Is every test needed?" This finds gold-plating and obsolete tests).
- **Bi-directional:** both directions.

## Test plan

A test plan is the document that answers **what, how, who, when and with what** for testing a release or project. The classic structure is based on IEEE 829:

1. **Test plan identifier**
2. **Introduction / objectives**
3. **Scope:** features in scope and out of scope
4. **Test approach / strategy:** levels, types, manual vs automation, tools
5. **Test items and environment:** builds, URLs, devices, browsers, test data
6. **Entry and exit criteria**
7. **Suspension and resumption criteria**
8. **Deliverables:** test cases, reports, RTM, defect reports
9. **Roles and responsibilities**
10. **Schedule and estimation**
11. **Risks and mitigations**
12. **Approvals**

### Sample test plan (summary) — "ShopEasy release 4.2"

| Section | Content |
|---------|---------|
| Objective | Validate the new "Buy Now Pay Later" (BNPL) payment option and the redesigned cart, and ensure no regression in checkout |
| In scope | BNPL eligibility and checkout, cart redesign, order emails, regression of checkout/payments/orders |
| Out of scope | Seller portal, loyalty program (unchanged), load testing (done by the performance team in release 4.3) |
| Approach | Functional testing (manual for new features), automated regression (Playwright, ~600 tests nightly), API tests for BNPL eligibility, exploratory sessions on payment failures, cross-browser on Chrome/Firefox/Safari + Android/iOS |
| Environment | QA (qa.shopeasy.test), UAT (uat.shopeasy.test), BNPL partner sandbox |
| Test data | 50 test users: new, eligible, ineligible, blocked; sandbox cards; BNPL sandbox profiles |
| Entry criteria | Stories "Ready for QA"; unit tests green; build deployed; smoke passes; sandbox credentials available |
| Exit criteria | 100% of P1/P2 cases executed; 95% pass rate; no open Critical/High defects; known Medium/Low defects approved by the product owner |
| Suspension | Smoke fails, or the BNPL sandbox is down for more than 4 hours |
| Deliverables | Test cases in TestRail, RTM, daily status, final test summary report |
| Schedule | 10 working days: test design days 1–2, execution days 3–8, regression and UAT support days 9–10 |
| Risks | BNPL sandbox instability → mitigation: mock eligibility responses for the UI tests. Late delivery of the cart redesign → mitigation: prioritise P1 flows and run regression in parallel |
| Roles | QA lead (plan and report), 2 manual QAs (features), 1 SDET (automation and API), PO (UAT sign-off) |

### Test strategy vs test plan

| Test strategy | Test plan |
|---------------|-----------|
| Organisation- or product-level, long-term | Release- or project-specific |
| Defines the general approach, standards, tools and levels | Applies the strategy with concrete scope, schedule, people and environments |
| Changes rarely | Created for each release |
| Usually written by the QA manager or architect | Usually written by the test lead |
| "We automate regression with Playwright and run it in CI on every merge" | "For release 4.2, 600 regression tests run nightly on QA from 5–8 Dec" |

## Test execution and reporting

**Execution statuses:** Pass, Fail (defect logged with a link), Blocked (can't run because of another defect or the environment), Not run, Skipped (descoped with a reason).

**Daily status report (example):**

```text
Release 4.2 — QA Status, Day 5 of 10
Executed: 312 / 420 (74%)   Passed: 281   Failed: 19   Blocked: 12
Defects: Critical 0 | High 3 | Medium 9 | Low 6 (open)
Blockers: BNPL sandbox timeout (BUG-512) blocks 12 cases; partner ETA tomorrow 11 AM
Risk: cart redesign delivered 1 day late; regression rescheduled to days 8–9
Plan for tomorrow: complete payment cases, retest 7 fixed bugs, exploratory session on BNPL failures
```

**Test summary report (end of cycle)** includes: scope covered, execution numbers, defect summary by severity and module, open defects with their risk, deviations from the plan, and a go/no-go recommendation.

## Test metrics (with formulas)

| Metric | Formula | Example |
|--------|---------|---------|
| Test execution % | Executed ÷ total planned × 100 | 312 ÷ 420 = 74.3% |
| Pass rate | Passed ÷ executed × 100 | 281 ÷ 312 = 90.1% |
| Defect density | Defects ÷ size (KLOC, function points or modules) | 36 defects ÷ 12 KLOC = 3 per KLOC |
| Defect removal efficiency (DRE) | Defects found before release ÷ (before + after release) × 100 | 95 ÷ (95 + 5) = 95% |
| Defect leakage | Defects found in UAT/production ÷ defects found in QA × 100 | 5 ÷ 95 = 5.3% |
| Defect rejection ratio | Rejected defects ÷ total reported × 100 | 4 ÷ 100 = 4% (high = unclear requirements or poor bug reports) |
| Requirement coverage | Requirements with tests ÷ total requirements × 100 | 48 ÷ 50 = 96% |
| Reopen rate | Reopened ÷ fixed × 100 | High = poor fixes or poor retesting |
| Automation coverage | Automated cases ÷ automatable cases × 100 | 600 ÷ 750 = 80% |

> [!INTERVIEW] Interviewers like DRE and leakage because they measure testing *effectiveness*, not just activity. Say: "We tracked defect leakage per release. When it rose, we did a root-cause analysis and added the missed scenarios to regression."

> [!WARNING] Don't present the test-case count or the number of bugs found as quality measures on their own. 1,000 test cases can still miss the critical path, and many bugs might mean poor code, or simply good testing. Metrics need context.

## Interview questions: test artifacts

### Beginner

#### Q1. What is the difference between a test scenario and a test case?

A scenario is a one-line "what to test" ("Verify password reset"). A test case is the detailed "how": preconditions, steps, data and an expected result. One scenario usually produces several test cases (valid email, unregistered email, expired link, reused link, and so on).

#### Q2. What fields does a test case contain?

ID, title, requirement link, preconditions, test data, steps, expected result, actual result, status, priority, type and author. The most important are clear steps and a specific, verifiable expected result.

#### Q3. What is an RTM and why is it used?

A requirement traceability matrix maps requirements to test cases (and defects). It ensures every requirement is covered, shows the impact of requirement changes, and supports audits and sign-off.

#### Q4. What does a test plan contain?

Objectives, scope (in and out), approach, environment and data, entry/exit criteria, suspension/resumption criteria, deliverables, roles, schedule, risks and mitigations, and approvals.

### Intermediate

#### Q5. Write test scenarios for a "Forgot password" feature.

- A registered email receives a reset link.
- An unregistered email shows a generic message (no enumeration).
- The link expires after N minutes.
- The link works only once.
- A new password must follow the policy and can't equal the last 3 passwords.
- Old sessions are logged out after a reset.
- The login works with the new password and fails with the old one.
- The rate limit on reset requests works.
- The email content and branding are correct.
- The link is invalid if tampered with.
- Requesting twice invalidates the first link (as per spec).

#### Q6. Difference between a test strategy and a test plan?

The strategy is the long-term, organisation-level approach (levels, tools, automation policy, standards). The plan is the release-level execution of that strategy (this release's scope, dates, people, environments and risks).

#### Q7. What is DRE and how do you calculate it?

Defect removal efficiency: the percentage of defects caught before release. DRE = defects found before release ÷ (before + after release) × 100. With 190 found in QA and 10 in production: 190 ÷ 200 = 95%.

#### Q8. A test can't be executed because of an environment outage. What status do you give it?

Blocked, with the reason and a reference (an environment ticket or a blocking defect ID). It is not Fail (the feature isn't proven broken) and not Pass. Blocked tests are reported separately because they are a schedule risk.

### Advanced

#### Q9. How do you keep test cases maintainable in a fast-changing agile product?

Write scenario-level cases plus a few detailed cases for complex rules. Use shared preconditions and data sets. Link cases to stories. Retire cases of removed features, and automate stable regression cases so the manual library stays small. Review the suite each sprint. Use exploratory charters for volatile UI.

#### Q10. Your pass rate is 98% but production still has many bugs. What could be wrong?

- The tests cover happy paths and not real user behaviour or data.
- Requirement coverage has gaps.
- The environment differs from production (configuration, data volume, integrations).
- Tests have weak assertions ("page loaded" instead of verifying values).
- Non-functional areas (performance, compatibility) aren't tested.
- Some tests are skipped or marked as passed without being run.

The fix is to analyse the escaped defects by root cause and add the missing coverage, rather than celebrating the pass rate.

### Scenario and tricky

#### Q11. You're asked to "write test cases for a pen" (or an elevator, or a lift). How do you answer?

Show structure, not random ideas. First clarify the requirements (type of pen, intended users). Then cover:
- **functional:** writes, ink flows, cap fits, click mechanism;
- **non-functional:** grip comfort, weight, ink lasts N pages, works at different temperatures;
- **negative:** writing on wet paper, dropping it from 1 m;
- **compatibility:** paper types;
- **safety:** non-toxic ink, the cap has an air hole;
- **packaging and labelling.**

Interviewers check that you ask questions and categorise.

#### Q12. Should every test case be automated later?

No. Automate stable, repetitive, high-value, data-driven and regression cases. Keep usability, exploratory and one-time cases manual, along with cases that need human judgement (visual design, CAPTCHA) or features that change often. See Guide 09 for automation ROI.

> [!FOLLOWUP] "How many test cases do you write per day?" (It depends on complexity; typically 20–40 detailed cases for a medium feature. Say you focus on coverage, not counts). "Which test management tool have you used?" (Jira with Xray or Zephyr, TestRail, Azure Test Plans — describe linking cases to stories and runs).
