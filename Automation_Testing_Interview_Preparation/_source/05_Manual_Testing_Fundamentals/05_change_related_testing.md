# Change-Related and Experience-Based Testing

Every build that reaches QA is a *change*. Most interview questions about smoke, sanity, regression and retesting are really asking: **"After a change, what do you test, in what order, and why?"** This chapter answers that, then covers exploratory testing, ad-hoc testing, end-to-end testing and static testing.

```mermaid
flowchart TB
  A["New build deployed to QA"] --> B{"Smoke test passes?"}
  B -- No --> R["Reject build, notify devs"]
  B -- Yes --> C["Retest fixed defects"]
  C --> D["Sanity on changed area"]
  D --> E["Regression on impacted areas"]
  E --> F["Exploratory sessions on risky areas"]
  F --> G["Report and sign-off"]
```

## Smoke testing

**What:** a short, broad and shallow set of checks run on every new build to decide whether the build is stable enough to test at all. It is sometimes called *build verification testing (BVT)*.

**Why:** spending a day testing a build where login is broken wastes the whole team's time. Smoke testing answers one question in 15–30 minutes: *"Is this build worth testing?"*

**When:** immediately after every deployment to a test environment, and often after production deployments too (production smoke).

**How:** pick the critical paths, one happy-path check each, with no deep validation.

Example smoke suite for an e-commerce site:

| # | Check | Expected |
|---|-------|----------|
| 1 | Home page loads | Page renders, no error banner |
| 2 | Login with a valid user | Lands on the dashboard |
| 3 | Search "shoes" | Results list appears |
| 4 | Open a product and add it to the cart | Cart count becomes 1 |
| 5 | Proceed to checkout | Address page opens |
| 6 | Place an order with a test card | Order confirmation number shown |
| 7 | Logout | Returns to the login page |

> [!INTERVIEW] Say: "Smoke is wide and shallow, decides build acceptance, and is the first thing we automate and run in CI after each deployment. If smoke fails, we reject the build instead of logging 50 defects."

## Sanity testing

**What:** a narrow and focused check of a specific area after a small change or bug fix, to confirm the change works and that nothing obviously broke around it.

**Why:** when there is no time for full regression (for example a hotfix), sanity gives quick confidence that the fix is rational ("sane").

**Example:** developers fixed "coupon SAVE10 applies 100% discount instead of 10%". Sanity testing: apply SAVE10, check 10% off, try one invalid coupon, check that the cart total and tax recalculate, remove the coupon. You don't re-test search or login.

### Smoke vs sanity

| Aspect | Smoke | Sanity |
|--------|-------|--------|
| Scope | Wide: whole application, critical paths | Narrow: one feature or fix |
| Depth | Shallow | Somewhat deeper on that area |
| Goal | Is the build testable? | Does the change work rationally? |
| When | Every new build | After minor changes or fixes, often before regression |
| Scripted? | Usually scripted and automated | Often unscripted, sometimes scripted |
| Analogy | Switching on a new TV to see if it powers up | Checking the channel you just retuned |

> [!WARNING] Many companies use these terms loosely or even swap them. In an interview, give the standard definitions, then add: "In my team we called the post-deployment check 'sanity', but it was functionally a smoke test." That shows real experience.

## Regression testing

**What:** re-running previously passed tests to make sure new changes (features, fixes, configuration, upgrades) have not broken existing functionality.

**Why:** software is interconnected. Changing the tax calculation can break invoices, refunds and reports. Regression catches these side-effects.

**When:**
- after bug fixes and new features;
- before every release (release regression);
- after environment changes: a new browser version, a database upgrade or a library update;
- after code refactoring.

### Regression selection strategies

Running everything every time is ideal but often impossible. Common strategies:

| Strategy | Description | When to use |
|----------|-------------|-------------|
| Retest all | Run the entire suite | Major release, big refactor, automated suite is fast |
| Selective / impact-based | Run tests for modules touched by the change and their dependencies | Normal sprints; needs impact analysis with developers |
| Priority-based | Run P1 tests first, then P2 if time allows | Tight deadlines |
| Risk-based | Focus on high-impact, high-failure-probability areas | Payment, security, compliance features |
| Corrective | Reuse existing tests unchanged when the specification hasn't changed | Small fixes |
| Progressive | Write new tests for changed specifications, then add them to the suite | New features |

**Impact analysis example:** a change to the discount service affects the cart, checkout, order history (displayed price), invoices (PDF amounts) and the refund amount calculation. So regression includes those areas, not just the coupon screen.

> [!TIP] Regression is the number-one candidate for automation: it is repetitive, stable and run often. A 3-year automation engineer should say: "Our regression suite has around N automated tests that run nightly; manual effort goes to new features and exploratory testing."

### Types of regression by scope

- **Unit regression:** re-run only the unit tests of the changed code (developers).
- **Partial regression:** the changed module plus the modules it integrates with.
- **Complete regression:** the whole product, typically before major releases.

## Retesting (confirmation testing)

**What:** executing the *same* test that failed, after the defect has been fixed, to confirm the fix.

**Example:** defect BUG-421, "User cannot log in with an email containing '+'". After the fix, retest exactly that: log in with `qa+1@test.com`. If it passes, close the bug. If it still fails, reopen it.

### Retesting vs regression

| Retesting | Regression |
|-----------|------------|
| Confirms a specific defect is fixed | Confirms the fix (or change) didn't break other things |
| Runs the failed test cases | Runs previously passed test cases |
| Planned around specific defects | Planned around impacted areas |
| Higher priority, done first | Done after retesting |
| Hard to automate in advance (depends on the defect) | Ideal for automation |
| Can't happen without a defect | Can happen without any defect (a new feature or config change) |

> [!INTERVIEW] The classic one-liner: "Retesting checks that the bug is gone; regression checks that no new bugs came in with the fix."

## Exploratory testing

**What:** simultaneous learning, test design and test execution. The tester explores the application guided by experience, curiosity and a goal, adapting each next step based on what they just observed.

**Why:** scripted tests find the bugs you predicted; exploratory testing finds the bugs you didn't predict. It is excellent for new features, unclear requirements and usability issues.

It is **not** random clicking. Good exploratory testing is structured with *charters* and *time-boxes*.

### Session-based test management (SBTM)

1. **Charter:** a mission statement. Template: *Explore {target} with {resources} to discover {information}.*
   Example: "Explore the checkout flow with expired, declined and 3-D Secure test cards to discover payment error-handling problems."
2. **Time-box:** usually 60–120 minutes of uninterrupted testing.
3. **Session notes:** what was tested, bugs found, questions, ideas for new tests.
4. **Debrief:** a short discussion with the lead covering coverage, risks and follow-up charters.

Sample session sheet:

| Field | Example |
|-------|---------|
| Charter | Explore the leave-application form with boundary dates to discover validation gaps |
| Tester / date | QA1, 12-Dec |
| Duration | 90 min (70% testing, 20% bug investigation, 10% setup) |
| Areas | Date picker, half-day option, holiday overlap, leave balance |
| Bugs | BUG-882: leave across a year boundary deducts from the wrong year's balance |
| Issues / questions | Should weekends inside a leave range be counted? |
| New ideas | Charter: leave for a part-time employee |

### Exploratory heuristics worth knowing

- **CRUD:** create, read, update and delete every entity.
- **Goldilocks:** too small, too big, just right.
- **Interruptions:** refresh, back button, lost network, session timeout in the middle of a flow.
- **Data types:** Unicode, emoji, very long strings, leading/trailing spaces, SQL-like text.
- **Personas:** a new user, an admin, a user with 1,000 orders, an accessibility user.
- **Tours:** money tour (the features customers pay for), landmark tour (key screens), back-alley tour (rarely used features).

## Ad-hoc and monkey testing

| Type | Description | Documentation |
|------|-------------|---------------|
| Ad-hoc | Informal, unplanned testing based on the tester's knowledge, with no charter | None or minimal |
| Buddy testing | A developer and a tester test a feature together, right after development | Minimal |
| Pair testing | Two testers on one machine: one drives, one observes and suggests | Session notes |
| Monkey testing | Random inputs and clicks to check the app doesn't crash (often tool-driven) | None |
| Gorilla testing | Hammering one module repeatedly with many inputs | Minimal |

Exploratory vs ad-hoc: exploratory has a goal, a time-box and notes; ad-hoc is fully informal.

## End-to-end testing

**What:** testing a complete business flow from start to finish across all integrated components (UI, APIs, database, third-party services) as a real user would experience it.

**Example (food delivery):** the customer searches for a restaurant, adds items and applies a coupon, then pays with UPI. The restaurant accepts the order, a delivery partner is assigned, live tracking updates, the order is delivered, the customer rates it, and the invoice email arrives.

**Why:** individual modules can pass alone yet fail together, for example because of a time-zone mismatch between the order service and the delivery service.

**Challenges:** slow, data-heavy, environment-dependent, flaky if third parties are unstable. That's why the test pyramid recommends **few** E2E tests, focused on the most valuable journeys (see Guide 09).

## Static testing and reviews

**Static testing** examines work products **without executing code**: requirements, designs, user stories, test cases and code. **Dynamic testing** executes the software.

**Why it matters:** defects found in requirements cost far less to fix than defects found in production (shift-left). A missing rule like "coupon cannot be combined with sale price" is cheap to fix in a story review.

### Types of reviews

| Review type | Formality | Led by | Purpose |
|-------------|-----------|--------|---------|
| Informal review | Low | Anyone | Quick feedback (a colleague reads your test cases) |
| Walkthrough | Low–medium | The author | Author explains the document, team asks questions, shares knowledge |
| Technical review | Medium | A moderator or technical lead | Peers check technical correctness against standards |
| Inspection | High | A trained moderator | Formal process with roles (author, moderator, scribe, reviewers), checklists, entry/exit criteria and metrics |

Other static techniques include static code analysis tools (ESLint, SonarQube) and requirement ambiguity checklists.

**What testers look for in a requirement review:** ambiguity ("fast", "user friendly"), missing negative cases, contradictions, untestable statements, missing error messages, unclear limits ("large file"), and missing non-functional targets.

| Static testing | Dynamic testing |
|----------------|-----------------|
| No code execution | Executes the code |
| Finds defects (causes) | Finds failures (symptoms) |
| Early: requirements and design | After a build is available |
| Reviews, walkthroughs, static analysis | Unit, integration, system, UAT |
| Cheaper fixes | Fixes cost more the later they are found |

## Interview questions: change-related testing

### Beginner

#### Q1. What is smoke testing?

A quick, broad check of the critical functionality of a new build to decide if it is stable enough for detailed testing. If login or checkout is broken, the build is rejected. It typically takes 15–30 minutes and is usually automated in CI after deployment.

#### Q2. What is regression testing and why is it needed?

Re-running previously passing tests after any change to ensure existing features still work. Code is interconnected: a change in the pricing logic can break invoices or refunds, so regression protects existing functionality from side-effects.

#### Q3. What is the difference between retesting and regression testing?

Retesting re-executes the failed test to confirm a specific bug is fixed. Regression re-executes passed tests in impacted areas to confirm the fix didn't break anything else. Retesting comes first and is defect-specific; regression follows and is ideal for automation.

#### Q4. What is exploratory testing?

Simultaneous learning, test design and execution guided by a charter and a time-box. The tester adapts based on what they observe. It finds unexpected bugs, especially in new features or with unclear requirements.

#### Q5. What is static testing? Give examples.

Testing without executing code: reviewing requirements, user stories, designs, test cases and code, plus static analysis tools. For example, finding during story grooming that the acceptance criteria don't say what happens when a coupon expires during checkout.

### Intermediate

#### Q6. Smoke vs sanity — explain with an example.

Smoke: on a new build of an HR portal, check that login, the dashboard, apply leave, approve leave and logout all work. It is broad and shallow. Sanity: after a fix to the leave-balance calculation, check the balance after applying, cancelling and rejecting a leave. It is narrow and focused on the change.

#### Q7. You have one day and 800 regression test cases. What do you do?

Do impact analysis with the developers to find the changed and dependent modules. Run the P1 and critical-path cases plus the cases for the impacted areas first. Use the automated suite to cover as much as possible in parallel. Do a short exploratory session on the riskiest change. Report clearly what was and wasn't covered, with the residual risk, so stakeholders can make an informed go/no-go decision.

#### Q8. How do you decide what goes into a smoke suite?

Take the flows whose failure would block most of the testing or most of the business: login, navigation, main transactions (search, add to cart, pay), key integrations, and logout. One happy path each, fast and stable. If a test can fail without making the build untestable, it probably belongs in regression, not smoke.

#### Q9. Is exploratory testing the same as ad-hoc testing?

No. Exploratory testing is structured: a charter (mission), a time-box, session notes and a debrief, so it is repeatable and reportable. Ad-hoc testing is completely informal, with no planning or documentation. Both rely on tester skill, but only exploratory testing produces traceable coverage.

#### Q10. What is a walkthrough vs an inspection?

A walkthrough is led by the author, who explains the work product to peers for understanding and feedback; it is fairly informal. An inspection is the most formal review: a trained moderator, defined roles, preparation with checklists, entry/exit criteria, logged defects and metrics.

### Advanced

#### Q11. How would you build a regression strategy for a product with weekly releases?

Tier the suite. A smoke tier runs on every deployment. A PR tier with fast API and component tests runs on every merge. A nightly full automated regression runs every night. A release tier adds manual checks for areas that are hard to automate. Tag tests by module and priority so impact-based subsets can run. Keep a living impact map (module → dependent tests). Review flaky and obsolete tests monthly. Track escaped defects to add missing regression cases.

#### Q12. A bug fix passed retesting but production users still report the issue. Possible reasons?

- The fix wasn't deployed to production (a version or configuration mismatch).
- The retest only covered one data variation; users hit another (a different browser, locale or account type).
- Caching or CDN content still serves old code.
- The fix depends on a feature flag that is off in production.
- The bug report's steps were incomplete.

The next steps are to compare versions, reproduce with production-like data, and widen the retest with equivalence classes.

#### Q13. How do you measure the effectiveness of exploratory testing?

Bugs found per session and their severity, coverage of the charters against the risk areas, the ratio of session time spent testing vs setup vs investigation, and new test ideas converted into regression cases. Also track defects that escaped to production in areas covered by exploratory sessions.

### Scenario and tricky

#### Q14. The smoke test fails at the payment step, but the developer says "just test the other modules". What do you do?

Explain the impact first: payment is a critical path, and most end-to-end flows and order-related features depend on it. If the other modules are truly independent (profile, search), you can agree to test them partially while the build is fixed, but formally mark the build as "failed smoke". Log a blocker defect and record that test results on this build are provisional. The decision goes to the test lead or manager, not just the developer.

#### Q15. Can regression testing be done without any defect being fixed?

Yes. Regression is triggered by any change: a new feature, a configuration change, an OS or browser upgrade, a database migration, a library update or refactoring. Retesting, however, always needs a fixed defect.

#### Q16. Is sanity testing a subset of regression?

It is often described that way, because it re-checks existing behaviour around a change. Practically, sanity is a quick, narrow confidence check that decides whether deeper regression is worth starting on that area.

> [!FOLLOWUP] "Who performs smoke testing?" (QA, or automated in CI; sometimes developers before handing over). "Can smoke tests be automated?" (Yes, and they should be: they run on every deployment). "What is BVT?" (Build verification testing — another name for smoke testing).
