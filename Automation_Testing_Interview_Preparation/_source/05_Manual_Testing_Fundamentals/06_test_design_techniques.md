# Test Design Techniques

Exhaustive testing is impossible (principle 2). A single age field accepting 1–120 has 120 valid values, and inputs combine across fields. Test design techniques give a **systematic way to pick the smallest set of tests that finds the most defects**. Interviewers love these because they show whether you design tests or just "click around".

| Category | Techniques | Based on |
|----------|-----------|----------|
| Black box (specification-based) | Equivalence partitioning, boundary value analysis, decision table, state transition, use case, pairwise | Requirements and behaviour |
| White box (structure-based) | Statement, branch, condition and path coverage | Code |
| Experience-based | Error guessing, exploratory testing, checklists | Tester knowledge |

## Equivalence partitioning (EP)

**Idea:** divide the inputs into groups (partitions) that the system should treat the same way. Test **one value per partition**: if one value in a partition works, the others should too.

**Example — the age field on an insurance form.** Rule: age must be 18–60 (whole numbers).

| Partition | Range | Valid? | Representative value |
|-----------|-------|--------|----------------------|
| P1 | less than 18 | Invalid | 10 |
| P2 | 18 to 60 | Valid | 35 |
| P3 | more than 60 | Invalid | 70 |
| P4 | non-numeric | Invalid | "abc" |
| P5 | decimal | Invalid | 25.5 |
| P6 | empty | Invalid | (blank) |

That gives 6 tests instead of hundreds.

**EP for non-numeric inputs:** a payment-method dropdown {Card, UPI, NetBanking, COD} gives 4 valid partitions (each behaves differently), plus "none selected" as an invalid one.

> [!TIP] Test invalid partitions **one at a time**. If you submit age = "abc" and name = "" together and get an error, you can't tell which validation fired. Combine multiple valid values freely, but isolate invalid ones.

## Boundary value analysis (BVA)

**Idea:** defects cluster at the edges of partitions. Developers write `<` where they meant `<=`. BVA tests the values **at, just below and just above** each boundary.

**Age 18–60 example:**

| Technique | Values to test |
|-----------|----------------|
| 2-value BVA | 17, 18, 60, 61 |
| 3-value BVA | 17, 18, 19, 59, 60, 61 |

**Password length 8–16 characters:** test 7, 8, 16 and 17 characters (2-value), and add 9 and 15 for 3-value.

**File upload max 5 MB:** test 4.99 MB, 5.00 MB, 5.01 MB, and 0 bytes (an empty file is an often-missed boundary).

**Date boundaries:** a hotel booking with check-out at least 1 day after check-in. Test same-day, next day, end of month (31 Jan → 1 Feb), leap day (28 Feb → 29 Feb 2028), and year end (31 Dec → 1 Jan).

### EP + BVA together — worked example

Requirement: "A discount applies on cart totals: below ₹500 no discount; ₹500–₹1999 gets 5%; ₹2000 and above gets 10%."

| Test | Cart total | Partition / boundary | Expected discount |
|------|-----------|----------------------|-------------------|
| T1 | 499.99 | Just below the boundary of P1 | 0 |
| T2 | 500.00 | Lower boundary of P2 | 5% = 25.00 |
| T3 | 1200 | Middle of P2 | 5% = 60.00 |
| T4 | 1999.99 | Upper boundary of P2 | 5% = 100.00 |
| T5 | 2000.00 | Lower boundary of P3 | 10% = 200.00 |
| T6 | 0 | Empty cart | 0, checkout disabled |
| T7 | -1 | Invalid (impossible via UI; test via API) | Rejected |

> [!INTERVIEW] When asked "How would you test a field that accepts 1–100?", answer with partitions *and* boundaries, plus invalid types (letters, spaces, decimals, negative numbers, very large numbers, leading zeros, copy-paste), and mention testing via the API too, because UI validation can be bypassed.

## Decision table testing

**Idea:** when the output depends on **combinations of conditions**, list every combination in a table so no rule is missed. It is great for business rules.

**Example — loan approval.** Conditions: salaried? credit score ≥ 700? existing loan?

| Rule | R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8 |
|------|----|----|----|----|----|----|----|----|
| Salaried | Y | Y | Y | Y | N | N | N | N |
| Score ≥ 700 | Y | Y | N | N | Y | Y | N | N |
| Existing loan | Y | N | Y | N | Y | N | Y | N |
| **Action: approve** | Review | Approve | Reject | Review | Review | Review | Reject | Reject |

With 3 binary conditions there are 2³ = 8 rules, so 8 test cases.

**Collapsing:** if the outcome doesn't depend on a condition in some rules, merge them with "–" (don't care). For example, R3 and R7 both reject when the score is low and a loan exists, whatever the salary. That reduces the test count while keeping coverage of the rules.

**Login example (simple):**

| Condition | R1 | R2 | R3 | R4 |
|-----------|----|----|----|----|
| Valid username | T | T | F | F |
| Valid password | T | F | T | F |
| Result | Dashboard | "Invalid credentials" | "Invalid credentials" | "Invalid credentials" |

Note that R2–R4 show the *same* generic message, which is a security best practice (don't reveal which field was wrong).

## State transition testing

**Idea:** when the system's behaviour depends on its **current state** and an **event**, model the states and transitions. Test valid transitions and also invalid ones (events that should be rejected in a given state).

**Example — account lockout:** three wrong passwords lock the account.

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> Attempt1: wrong password
  Attempt1 --> Attempt2: wrong password
  Attempt2 --> Locked: wrong password
  Attempt1 --> LoggedIn: correct password (counter reset)
  Attempt2 --> LoggedIn: correct password (counter reset)
  Locked --> Active: admin unlock or 30 min timeout
  Active --> LoggedIn: correct password
```

State table (rows = current state, columns = event):

| Current state | Correct password | Wrong password | Admin unlock |
|---------------|------------------|----------------|--------------|
| Active | LoggedIn | Attempt1 | (invalid, no change) |
| Attempt1 | LoggedIn, counter reset | Attempt2 | (invalid) |
| Attempt2 | LoggedIn, counter reset | Locked | (invalid) |
| Locked | **Stays locked** (important negative test) | Stays locked | Active |

Key tests:
1. Wrong, wrong, correct → logged in, and the counter resets (a following wrong attempt goes to Attempt1, not Locked).
2. Wrong ×3 → locked. Then the correct password still fails.
3. Locked → admin unlock → login works.
4. Locked → wait 30 minutes → login works.

**Other good state-transition examples:** order status (Placed → Packed → Shipped → Delivered / Cancelled / Returned), the defect lifecycle, ATM sessions, and leave requests (Draft → Submitted → Approved/Rejected → Cancelled).

> [!WARNING] A common miss: testing only valid transitions. Ask "Can I cancel an order that's already *Delivered*?" and "Can I approve a leave that was *Cancelled*?" Invalid transitions are where real bugs live, often reachable via the API or the browser back button.

## Use case testing

**Idea:** derive tests from use cases or user journeys: a main success scenario plus alternate and exception flows.

**Use case: withdraw cash from an ATM**

- **Main flow:** insert card → enter PIN → choose Withdraw → enter amount → collect cash → collect card → receipt.
- **Alternate flows:** choose another account type; request a receipt by SMS instead of paper.
- **Exceptions:** wrong PIN 3 times (card retained); insufficient balance; amount not a multiple of 100; daily limit exceeded; ATM short of cash; network failure after the debit but before the cash is dispensed (the account must be auto-reversed).

Each flow becomes at least one test case. Use cases are great for end-to-end and UAT tests.

## Pairwise (all-pairs) testing

**Idea:** most defects are triggered by a single factor or an interaction between **two** factors. Instead of testing all combinations, test every **pair** of values at least once.

**Example:** browser {Chrome, Firefox, Safari} × OS {Windows, macOS} × user {Guest, Member, Admin}.
- All combinations: 3 × 2 × 3 = 18.
- Pairwise needs only about 9 combinations to cover every pair:

| # | Browser | OS | User |
|---|---------|----|------|
| 1 | Chrome | Windows | Guest |
| 2 | Chrome | macOS | Member |
| 3 | Chrome | Windows | Admin |
| 4 | Firefox | macOS | Guest |
| 5 | Firefox | Windows | Member |
| 6 | Firefox | macOS | Admin |
| 7 | Safari | macOS | Guest |
| 8 | Safari | Windows | Member |
| 9 | Safari | macOS | Admin |

(Safari on Windows is unrealistic. Real pairwise tools such as PICT let you add constraints like this.)

The savings grow quickly: 10 parameters with 4 values each give 1,048,576 combinations, but pairwise needs only around 30 tests.

## Error guessing

**Idea:** use experience to guess where developers make mistakes. Common error-guessing checklist:

- empty input, only spaces, leading/trailing spaces;
- special characters: `' " < > & ; --` (also basic injection and XSS indicators);
- very long input (5,000 characters), emoji, non-Latin scripts (Hindi, Arabic right-to-left);
- zero, negative numbers, decimals where integers are expected, numbers with commas (1,000);
- duplicate submission (double-click the "Pay" button);
- browser back after a payment, refreshing the confirmation page;
- session timeout in the middle of a form;
- uploading a file with the wrong extension, or a renamed `.exe` as `.jpg`;
- date fields: 29 Feb, 31 Apr, time zones, daylight saving changes;
- concurrent edits by two users of the same record.

## White box techniques (awareness for testers)

```text
function shippingFee(total, isPrime) {
  if (total >= 500 || isPrime) {
    return 0;
  }
  return 40;
}
```

| Coverage | Requirement | Minimum tests |
|----------|-------------|---------------|
| Statement | Every line runs once | total=600 (fee 0) and total=100, not prime (fee 40): 2 tests |
| Branch / decision | Every decision is both true and false | The same 2 tests satisfy it here |
| Condition | Each atomic condition (`total>=500`, `isPrime`) is both true and false | (600, false) and (100, true) covers each condition, but both decisions are true, so the false branch isn't covered |
| Condition/decision | Both of the above | (600, false), (100, true), (100, false) |

## Choosing the right technique

| Situation | Best technique |
|-----------|----------------|
| Numeric or length ranges | EP + BVA |
| Many business rules combining conditions | Decision table |
| Workflows with statuses | State transition |
| User journeys, UAT | Use case |
| Configuration or compatibility matrices | Pairwise |
| Unclear requirements, new features | Exploratory + error guessing |

## Interview questions: test design

### Beginner

#### Q1. What is equivalence partitioning?

Dividing inputs into groups the system treats the same way and testing one representative value from each group. For an age field of 18–60: one value below 18, one between 18 and 60, one above 60, plus invalid types. It reduces test count without losing coverage.

#### Q2. What is boundary value analysis?

Testing at and around the edges of valid ranges because defects cluster there. For 18–60: 17, 18, 60 and 61 (and 19 and 59 for 3-point BVA).

#### Q3. Why can't we test every input?

The input space is effectively infinite once combinations, sequences, timing and environments are considered. Techniques give maximum defect-detection with a manageable number of tests.

### Intermediate

#### Q4. Write test cases for a password field: 8–16 characters, at least one uppercase letter, one digit and one special character.

Boundaries: 7, 8, 16 and 17 characters. Valid: `Passw0rd!` (9 characters). Missing uppercase: `passw0rd!`. Missing digit: `Password!`. Missing special character: `Passw0rdA`. Only spaces. Leading/trailing spaces (are they trimmed?). Unicode characters. Paste vs type. Masking and the show/hide toggle. The error message text for each rule. The password isn't echoed in the URL or logs. The API rejects an invalid password even if UI validation is bypassed.

#### Q5. When do you use a decision table instead of EP?

When the outcome depends on combinations of conditions, not on single input ranges. Examples are insurance premium rules, loan eligibility, discounts based on member type plus cart value plus coupon, and shipping charges based on location plus weight plus a prime flag.

#### Q6. Explain state transition testing with an example from your project.

Example: an order lifecycle. States: Placed, Confirmed, Shipped, Delivered, Cancelled, Returned. I test valid transitions (Placed → Cancelled is allowed) and invalid ones (Delivered → Cancelled must be blocked; Return is allowed only within 7 days of Delivered). I also test that each state shows the correct buttons and emails.

### Advanced

#### Q7. How many test cases does a decision table with 4 binary conditions need, and how can you reduce them?

2⁴ = 16 rules at full coverage. Reduce them by collapsing rules where a condition doesn't affect the outcome ("don't care"), by removing impossible combinations (for example "guest user" and "has saved card"), and, for low-risk interactions, by applying pairwise. Justify the reductions with a risk analysis.

#### Q8. How do you apply BVA to non-numeric data?

Use ordered or limited attributes:
- **string length:** min−1, min, max, max+1;
- **dates:** first and last day of a month, leap years, time-zone midnight;
- **lists:** 0, 1 and the maximum number of items (cart limit 10 → test 9, 10, 11);
- **file size and count:** at the limit, just over;
- **pagination:** exactly the page size, page size + 1.

#### Q9. What is the difference between branch and condition coverage?

Branch coverage needs each decision outcome (true and false) at least once. Condition coverage needs each atomic boolean condition inside the decision to be true and false. With `if (a || b)`, the tests (a=T, b=F) and (a=F, b=T) give full condition coverage but never make the decision false, so branch coverage is incomplete. Modified condition/decision coverage (MC/DC), used in avionics, requires each condition to independently affect the outcome.

### Scenario and tricky

#### Q10. How would you test a "Transfer funds" feature with a ₹1–₹1,00,000 per-transaction limit and a ₹2,00,000 daily limit?

- **BVA per transaction:** 0, 1, 1,00,000 and 1,00,001.
- **Daily limit (state over the day):** transfer 1,00,000 + 1,00,000 = allowed; one more rupee = blocked. Check whether the limit resets at midnight in the correct time zone.
- **Other partitions:** decimals (paise), insufficient balance, the beneficiary not yet activated (cooling period), a self-transfer.
- **Concurrency:** two transfers submitted at the same time that together exceed the limit.
- **Idempotency:** a double-click must not transfer twice.
- **Audit:** an SMS/email notification and the statement entry.

#### Q11. Is BVA applicable to a dropdown?

Mostly no, because a dropdown's values aren't a continuous range. EP applies (each option is a partition). However, if the dropdown is ordered and drives limits (quantity 1–10), test the first and last options, and test the API with values outside the list (0, 11), because a dropdown restricts only the UI.

> [!FOLLOWUP] "Which technique finds the most bugs?" (Combined EP+BVA for inputs; there is no single best technique — mix them based on risk). "Can these techniques be applied to API testing?" (Yes: EP/BVA on payload fields, state transition on resource status, decision tables on business rules — see Guide 06).
