# Filtering, Chaining and Strict Mode

Real pages repeat things: 20 product cards, 50 table rows, three "Delete" buttons. The previous chapter showed *how to find* an element. This chapter shows how to **narrow down to the right one** without brittle indexes or XPath.

## Strict mode

Every Playwright **action** (`click`, `fill`, `check`...) and every single-element **assertion** (`toHaveText` on one element, `toBeVisible`...) requires the locator to resolve to **exactly one** element. If it matches more than one, Playwright throws instead of guessing.

```text
Error: locator.click: Error: strict mode violation: getByRole('button', { name: 'Delete' }) resolved to 3 elements:
    1) <button>Delete</button> aka getByRole('row', { name: 'Asha QA Delete' }).getByRole('button')
    2) <button>Delete</button> aka getByRole('row', { name: 'Ravi Dev Delete' }).getByRole('button')
    ...
```

| Why strict mode exists | What to do when it fires |
|---|---|
| Selenium's `findElement` silently took the *first* match, so tests clicked the wrong element and passed | Make the locator more specific: scope it to a container, `filter()`, a better role/name |
| Page order changes (a new banner, A/B test) would silently change which element gets clicked | Use `first()`/`nth()` **only** when the order really is the requirement ("the newest item is first") |

> [!INTERVIEW] "Strict mode is a feature, not an obstacle. The error message even suggests unique locators. I fix the locator instead of adding `.first()`, because `.first()` just hides the ambiguity."

Methods that work on **many** elements don't apply strict mode: `count()`, `all()`, `allTextContents()`, `allInnerTexts()`, and list assertions such as `toHaveCount()` and `toHaveText([...])`.

## Chaining: searching inside a container

Calling a locator method on a locator searches **inside** the first one's matches:

```ts
const cart = page.getByTestId('mini-cart');
await cart.getByRole('button', { name: 'Checkout' }).click();

const dialog = page.getByRole('dialog', { name: 'Edit profile' });
await dialog.getByLabel('Email').fill('asha@test.com');
await dialog.getByRole('button', { name: 'Save' }).click();
```

Scoping to a region (dialog, form, navigation, card, row) is the most natural way to make locators unique, and it reads like the test case: "in the edit dialog, click Save".

## filter(): hasText, hasNotText, has, hasNot, visible

```ts
const cards = page.getByTestId('product-card');

// card that contains the text
await cards.filter({ hasText: 'Wireless Mouse' })
  .getByRole('button', { name: 'Add to cart' }).click();

// exact text match with a regex
await cards.filter({ hasText: /^Mouse$/ }).click();

// card that does NOT contain "Out of stock"
const available = cards.filter({ hasNotText: 'Out of stock' });
await expect(available).toHaveCount(18);

// card that contains a matching child element
const discounted = cards.filter({ has: page.getByTestId('discount-badge') });

// card without a child element
const noRating = cards.filter({ hasNot: page.getByRole('img', { name: /stars/ }) });

// only visible matches (Playwright 1.51+)
const visibleToasts = page.getByRole('alert').filter({ visible: true });
```

| Option | Keeps elements that... | Notes |
|---|---|---|
| `hasText` | contain the text anywhere inside (case-insensitive substring) | Use a regex for exact or case-sensitive matching |
| `hasNotText` | don't contain the text | |
| `has` | contain an element matching an inner locator | The inner locator is **relative** to each candidate: build it from `page`, but don't scope it to some other container |
| `hasNot` | don't contain such an element | |
| `visible` | are (or aren't) visible | Replaces old `:visible` CSS hacks |

> [!WARNING] The inner locator in `has` is queried *inside each candidate*. `cards.filter({ has: page.getByTestId('sidebar').getByText('New') })` matches nothing, because the sidebar isn't inside a card.

## Working with tables

```ts
const rows = page.getByRole('row');

// the row that contains "Ravi", then the Delete button in that row
const raviRow = rows.filter({ hasText: 'Ravi' });
await raviRow.getByRole('button', { name: 'Delete' }).click();

// a row matching TWO conditions: chain filters
const activeQaRow = rows
  .filter({ hasText: 'QA' })
  .filter({ has: page.getByRole('cell', { name: 'Active', exact: true }) });
await expect(activeQaRow).toHaveCount(1);

// read a column: the 3rd cell of every data row (skip the header row)
const salaries = await page.getByRole('row').filter({ has: page.getByRole('cell') })
  .locator('td:nth-child(3)').allTextContents();
```

Each row's accessible name is the text of its cells, so `getByRole('row', { name: /Ravi/ })` also works for simple tables.

> [!TIP] For data-heavy grids, build a small `Table` helper: `rowByText(text)`, `cell(rowText, columnName)` (look up the header index first). Guide 02 shows a full component-object version.

## first(), last(), nth()

```ts
await page.getByRole('listitem').first().click();
await page.getByRole('listitem').last().click();
await page.getByRole('listitem').nth(2).click();     // 0-based: the THIRD item
await page.getByRole('listitem').nth(-1).click();    // same as last()
```

Use them when **position is the requirement** ("the newest notification is at the top"). Avoid them as a quick fix for strict-mode errors.

## and() and or()

```ts
// element must match BOTH locators
const saveButton = page.getByRole('button').and(page.getByTitle('Save changes'));

// element matches EITHER: useful when the UI shows one of two states
const newEmail = page.getByRole('button', { name: 'New' });
const dialog = page.getByText('Confirm security settings');
await expect(newEmail.or(dialog).first()).toBeVisible();
if (await dialog.isVisible()) {
  await page.getByRole('button', { name: 'Dismiss' }).click();
}
await newEmail.click();
```

`or()` is the clean way to handle "either the dashboard or an onboarding popup appears". If both can be visible at once, add `.first()` to avoid a strict-mode error.

## Iterating over many elements

```ts
// count
const items = page.getByRole('listitem');
await expect(items).toHaveCount(5);          // waits, unlike count()

// all texts at once
await expect(items).toHaveText(['Apple', 'Banana', 'Cherry', 'Date', 'Elderberry']);
await expect(items).toContainText(['Banana', 'Date']);   // subset, in order

// loop over the elements when you really need to act on each one
for (const item of await items.all()) {
  await expect(item).toHaveAttribute('data-status', 'ready');
}
```

> [!WARNING] `count()`, `all()` and `allTextContents()` **don't wait**. They return what's on the page right now, which might be 0 while the list is still loading. Wait first (`await expect(items).toHaveCount(5)` or `await expect(items.first()).toBeVisible()`), or use the list assertions, which retry.

## Locating relative to layout (legacy pseudo-classes)

Playwright's CSS engine supports `:has-text()`, `:text()`, `:visible`, `:nth-match()` and the layout selectors `:right-of()`, `:left-of()`, `:above()`, `:below()`, `:near()`.

> [!OUTDATED] The layout selectors are **deprecated**: results depend on the screen size and layout, so they're unreliable. Prefer `filter()`, chaining and roles. Recognise `:has-text()` in old code and replace it with `filter({ hasText })`.

## Question bank: filtering, chaining and strict mode

### Beginner

### Q1. What is strict mode in Playwright?
Actions and single-element assertions require the locator to match exactly one element. With 0 matches Playwright waits (and eventually times out); with 2+ matches it throws a "strict mode violation" immediately, listing the candidates.

### Q2. How do you select the 2nd of several matching elements?
`locator.nth(1)` (it's 0-based). But first ask whether position is really the requirement. Usually filtering by text or by a child element is more robust.

### Q3. How do you click the Delete button in the row for user "Ravi"?
`await page.getByRole('row').filter({ hasText: 'Ravi' }).getByRole('button', { name: 'Delete' }).click();`

### Intermediate

### Q4. Difference between `filter({ hasText })` and `getByText()`?
`getByText` finds the element whose own text matches (the smallest element containing it). `filter({ hasText })` keeps **containers** (cards, rows) that contain the text anywhere inside, so you can then act on another element in the same container.

### Q5. Why can `locator.count()` give 0 even though the items appear on the screen a moment later?
`count()` is a snapshot that doesn't auto-wait. Use `await expect(locator).toHaveCount(n)`, which retries, or wait for the first item to be visible before counting.

### Q6. When would you use `locator.or()`?
When either of two UI states is valid, e.g. "the dashboard or the 'Update your password' prompt". Wait for `a.or(b)` to be visible, then branch on which one is showing.

### Advanced

### Q7. Rows must match two conditions — department "QA" and status "Active". How?
Chain filters: `rows.filter({ hasText: 'QA' }).filter({ has: page.getByRole('cell', { name: 'Active', exact: true }) })`. Each `filter` narrows the previous set. `exact: true` stops "Inactive" from matching "Active".

### Q8. A `has` filter returns nothing even though the element exists. Why?
The inner locator is evaluated relative to each candidate element. If it's chained from a different container, or the element lives outside the candidate (e.g. a tooltip portal rendered at the end of `<body>`), it can't match. Build the inner locator from `page`, and make sure the target really is a descendant.

### Scenario

### Q9. A test fails with "strict mode violation: resolved to 2 elements" only on the mobile project. What happened?
Responsive layouts often render the same control twice (a desktop nav and a hidden mobile nav) and toggle visibility with CSS. On mobile both may be in the DOM. Scope to the visible region (`getByRole('navigation', { name: 'Mobile' })`), use `filter({ visible: true })`, or fix the accessibility tree so hidden duplicates are `aria-hidden`.

### Q10. An e-commerce listing loads 20 items and then 20 more on scroll. How do you verify that 40 items appear after scrolling?
`await page.getByTestId('product-card').last().scrollIntoViewIfNeeded()` (or `page.mouse.wheel`), then `await expect(page.getByTestId('product-card')).toHaveCount(40)`. The assertion waits for lazy loading. Don't use a fixed sleep.

### Tricky

### Q11. Does `page.getByRole('button').first()` ever throw a strict-mode error?
No. `first()` explicitly picks one element. It also hides ambiguity, which is why reviewers question it.

### Q12. Does `filter({ hasText: 'Active' })` also match rows containing "Inactive"?
Yes: `hasText` with a string is a case-insensitive substring match. Use a regex with word boundaries (`/\bActive\b/`) or filter by an exact cell: `has: page.getByRole('cell', { name: 'Active', exact: true })`.

> [!FOLLOWUP] "How do you verify a list is sorted?" (read texts with `allTextContents()` after waiting, then compare with a sorted copy — see the JavaScript guide) - "How do you get the index of a row containing some text?" (`allTextContents()` then `findIndex`) - "How would you handle a virtualised grid where only visible rows are in the DOM?" (scroll the grid container step by step and collect rows, or verify through the API).
