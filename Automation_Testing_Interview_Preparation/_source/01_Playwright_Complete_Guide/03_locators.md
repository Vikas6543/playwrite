# Locators and Selectors

Locators are the single most important Playwright topic in interviews. If your locators are weak, every other good practice (auto-waiting, POM, retries) cannot save the suite. This chapter covers what a locator is, the built-in `getBy*` locators, CSS and XPath, and how to choose between them.

## What is a locator?

A **locator** is a *description* of how to find element(s) on the page – not the element itself. Think of it as a saved search query.

```ts
import { test, expect } from '@playwright/test';

test('a locator is lazy', async ({ page }) => {
  // 1. Creating the locator does NOT touch the page – nothing exists yet
  const addToCart = page.getByRole('button', { name: 'Add to cart' });

  // 2. The button is rendered later
  await page.setContent(`
    <div id="app"></div>
    <script>
      setTimeout(() => {
        document.getElementById('app').innerHTML = '<button>Add to cart</button>';
      }, 300);
    </script>`);

  // 3. The query runs only now – and it waits for the button to appear
  await addToCart.click();
  await expect(addToCart).toBeVisible();
});
```

> [!OUTPUT] The test passes. The locator was created before the button existed; `click()` resolved it when it was called, waited about 300 ms for it to appear, then clicked.

Three properties make locators powerful:

| Property | Meaning | Why it matters |
|---|---|---|
| **Lazy** | Nothing is searched until you act or assert | You can define locators in a page object constructor before the page loads |
| **Re-resolved every time** | Each action runs the query again against the current DOM | No `StaleElementReferenceException` – if React re-renders the button, the next call finds the new one |
| **Strict** | An action on a locator that matches 2+ elements throws | You never click the wrong "Delete" button silently |

```mermaid
flowchart TB
  A["Locator created (just a query)"] --> B["Action or assertion called"]
  B --> C["Resolve query in the current DOM"]
  C --> D{"Exactly one match?"}
  D -- "0 matches" --> E["Wait and retry until timeout"]
  E --> C
  D -- "2+ matches" --> F["Strict mode violation error"]
  D -- "1 match" --> G["Actionability checks, then act"]
```

> [!INTERVIEW] "A locator in Playwright is a lazy, re-resolvable, strict query. It is evaluated only when I perform an action or assertion, and it is evaluated again every time, so stale element errors do not exist in Playwright."

## The recommended locator priority

Playwright's guidance is to locate elements **the way users and assistive technology perceive them**, not by implementation details.

| Priority | Locator | Use when | Example |
|---|---|---|---|
| 1 | `getByRole()` | Almost always – buttons, links, inputs, checkboxes, headings, rows, dialogs | `getByRole('button', { name: 'Pay now' })` |
| 2 | `getByLabel()` | Form fields with a visible label | `getByLabel('Email address')` |
| 3 | `getByPlaceholder()` | Inputs without a label but with a placeholder | `getByPlaceholder('Search products')` |
| 4 | `getByText()` | Non-interactive text: messages, paragraphs, spans | `getByText('Order placed successfully')` |
| 5 | `getByAltText()` | Images and image inputs | `getByAltText('Company logo')` |
| 6 | `getByTitle()` | Elements with a `title` attribute (tooltips, icons) | `getByTitle('Delete row')` |
| 7 | `getByTestId()` | No stable user-facing attribute exists, or text changes per language | `getByTestId('cart-total')` |
| 8 | `locator('css')` | Structural needs: tables, attributes, third-party widgets | `locator('table.orders tbody tr')` |
| 9 | `locator('xpath=...')` | Last resort: legacy DOM, need to walk *up* to an ancestor | `locator('xpath=//td[.="INV-42"]/..')` |

Why user-facing locators first?

1. **Resilience** – class names and DOM structure change with every redesign; "Pay now" button text rarely does.
2. **Accessibility for free** – if `getByRole('button', { name: 'Pay now' })` cannot find your button, a screen-reader user cannot either. Your tests become an accessibility smoke check.
3. **Readability** – the test reads like a manual test case.

## getByRole – the default choice

`getByRole(role, options)` finds elements by their **ARIA role** (explicit `role="..."` or implicit from the HTML tag) and usually by their **accessible name**.

### Implicit roles you must know

| HTML | Implicit role |
|---|---|
| `<button>`, `<input type="submit">`, `<input type="button">` | `button` |
| `<a href="...">` | `link` (an `<a>` without `href` has no link role) |
| `<input type="text">`, `<input type="email">`, `<textarea>` | `textbox` |
| `<input type="search">` | `searchbox` |
| `<input type="checkbox">` | `checkbox` |
| `<input type="radio">` | `radio` |
| `<select>` | `combobox` (single) or `listbox` (multiple / size > 1) |
| `<option>` | `option` |
| `<h1>` – `<h6>` | `heading` (with `level`) |
| `<img alt="...">` | `img` |
| `<table>`, `<tr>`, `<td>`, `<th>` | `table`, `row`, `cell`, `columnheader` / `rowheader` |
| `<ul>`, `<ol>`, `<li>` | `list`, `listitem` |
| `<nav>`, `<main>`, `<header>`, `<footer>` | `navigation`, `main`, `banner`, `contentinfo` |
| `<dialog>` | `dialog` |
| `<input type="range">` | `slider` |
| `<input type="number">` | `spinbutton` |

### How the accessible name is computed (simplified)

The "name" is what a screen reader announces. In priority order:

1. `aria-labelledby` (text of the referenced element)
2. `aria-label`
3. `<label for="id">` or a wrapping `<label>` (for form fields)
4. Text content (for buttons, links, headings, cells)
5. `alt` (images), `title`, `placeholder` as fallbacks

So `<button aria-label="Close dialog">X</button>` has the name **"Close dialog"**, not "X".

### getByRole options

| Option | Type | Example | Meaning |
|---|---|---|---|
| `name` | string or RegExp | `{ name: 'Sign in' }` | Accessible name – **substring, case-insensitive** by default |
| `exact` | boolean | `{ name: 'Sign in', exact: true }` | Name must match fully and case-sensitively |
| `level` | number | `getByRole('heading', { level: 2 })` | Heading level |
| `checked` | boolean | `getByRole('checkbox', { checked: true })` | Checked state (also `aria-checked`) |
| `disabled` | boolean | `getByRole('button', { disabled: false })` | Disabled state |
| `expanded` | boolean | `getByRole('button', { expanded: true })` | `aria-expanded` |
| `pressed` | boolean | `getByRole('button', { pressed: true })` | Toggle buttons (`aria-pressed`) |
| `selected` | boolean | `getByRole('tab', { selected: true })` | Tabs / options (`aria-selected`) |
| `includeHidden` | boolean | `{ includeHidden: true }` | Also match elements hidden from the accessibility tree |
| `description` | string or RegExp | `{ description: 'Opens in new tab' }` | Accessible description (`aria-describedby`) |

### A runnable example – banking login page

```ts
import { test, expect } from '@playwright/test';

const loginPage = `
  <header><nav aria-label="Main"><a href="/help">Help</a></nav></header>
  <main>
    <h1>Secure Bank</h1>
    <h2>Sign in to online banking</h2>
    <form>
      <label for="user">Customer ID</label>
      <input id="user" type="text" />
      <label>Password <input type="password" /></label>
      <label><input type="checkbox" /> Remember me</label>
      <button type="submit">Sign in</button>
      <button type="button" aria-label="Show password">👁</button>
      <button type="button" disabled>Sign in with OTP</button>
    </form>
  </main>`;

test('getByRole finds elements like a screen reader would', async ({ page }) => {
  await page.setContent(loginPage);

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Secure Bank');
  await expect(page.getByRole('heading', { name: 'Sign in to online banking' })).toBeVisible();

  await page.getByRole('textbox', { name: 'Customer ID' }).fill('CUST-1001');
  await page.getByRole('checkbox', { name: 'Remember me' }).check();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(1);

  // aria-label wins over the emoji text content
  await expect(page.getByRole('button', { name: 'Show password' })).toBeVisible();

  // 'Sign in' alone is a substring of 'Sign in with OTP' too -> use exact
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Sign in with OTP' })).toBeDisabled();

  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText('Help');
});
```

> [!OUTPUT] The test passes. Notice that the password field has no `textbox` role (password inputs are intentionally excluded from the accessibility role `textbox`), so you would locate it with `getByLabel('Password')`.

> [!WARNING] `getByRole('button', { name: 'Sign in' })` would match **both** "Sign in" and "Sign in with OTP" because the name match is a case-insensitive substring. Clicking it throws a strict mode violation. Use `exact: true` or a RegExp like `/^Sign in$/`.

## getByText

Finds an element by its **text content**. Best for non-interactive content: success messages, labels in cards, table text.

| Call | Matches |
|---|---|
| `getByText('order placed')` | Substring, case-insensitive, whitespace normalised: "Your **Order placed** successfully" |
| `getByText('Order placed', { exact: true })` | Whole text, case-sensitive: only elements whose text is exactly "Order placed" |
| `getByText(/order #\d+ placed/i)` | Regular expression |

```ts
import { test, expect } from '@playwright/test';

test('getByText variants', async ({ page }) => {
  await page.setContent(`
    <p>Your order #A1029 has been placed.</p>
    <p>Order</p>
    <span>Total:   <b>$49.00</b></span>`);

  await expect(page.getByText('has been placed')).toBeVisible();
  await expect(page.getByText(/order #A\d+ has been placed/)).toBeVisible();
  await expect(page.getByText('Order', { exact: true })).toHaveCount(1);
  await expect(page.getByText('$49.00')).toBeVisible();
});
```

> [!OUTPUT] Passes. `getByText('Order')` without `exact` would match 2 paragraphs (both contain "order"), but with `exact: true` only the second one matches.

How text matching works internally: Playwright finds the **smallest element** containing the text. In `<span>Total: <b>$49.00</b></span>`, `getByText('$49.00')` returns the `<b>`, not the `<span>`.

> [!TIP] Do not use `getByText` for buttons and links. `getByRole('button', { name: 'Save' })` is stricter (it checks the element is a button) and also matches `aria-label`. Use `getByText` for text-only content.

## getByLabel

Finds form controls by the text of their associated label. It understands every common labelling technique:

```ts
import { test, expect } from '@playwright/test';

test('getByLabel supports every labelling style', async ({ page }) => {
  await page.setContent(`
    <label for="fn">First name</label><input id="fn" />
    <label>Last name <input /></label>
    <input aria-label="Employee ID" />
    <span id="dept-label">Department</span><select aria-labelledby="dept-label">
      <option>QA</option><option>Dev</option>
    </select>`);

  await page.getByLabel('First name').fill('Asha');
  await page.getByLabel('Last name').fill('Rao');
  await page.getByLabel('Employee ID').fill('HR-778');
  await page.getByLabel('Department').selectOption('Dev');

  await expect(page.getByLabel('First name')).toHaveValue('Asha');
  await expect(page.getByLabel('Department')).toHaveValue('Dev');
});
```

> [!OUTPUT] Passes – `<label for>`, wrapping label, `aria-label` and `aria-labelledby` all work.

Use `getByLabel` for **HR portals, registration and checkout forms** – the label text is what the business writes in the test case ("Enter First name").

## getByPlaceholder, getByAltText, getByTitle

```ts
import { test, expect } from '@playwright/test';

test('placeholder, alt text and title', async ({ page }) => {
  await page.setContent(`
    <input placeholder="Search for flights, hotels..." />
    <img src="data:," alt="Acme Travel logo" />
    <button title="Delete booking">🗑</button>
    <span title="Prices include taxes">ⓘ</span>`);

  await page.getByPlaceholder('Search for flights').fill('Paris');
  await expect(page.getByPlaceholder('Search for flights')).toHaveValue('Paris');
  await expect(page.getByAltText('Acme Travel logo')).toBeVisible();
  await expect(page.getByTitle('Delete booking')).toBeVisible();
  await expect(page.getByTitle('Prices include taxes')).toHaveText('ⓘ');
});
```

> [!OUTPUT] Passes. All three accept `{ exact: true }` and RegExp like the other `getBy*` methods.

| Locator | Attribute used | Typical use |
|---|---|---|
| `getByPlaceholder` | `placeholder` | Search boxes, inputs without visible labels |
| `getByAltText` | `alt` on `img`, `area`, `input[type=image]` | Logos, product images, image buttons |
| `getByTitle` | `title` | Icon buttons with tooltips, info icons |

> [!NOTE] A placeholder disappears when the user types, so it is a weaker label. If developers can add a proper `<label>`, `getByLabel` is better for both tests and accessibility.

## getByTestId and testIdAttribute

`getByTestId('checkout-total')` finds an element by a dedicated test attribute – by default `data-testid`.

```ts
import { test, expect } from '@playwright/test';

test('getByTestId', async ({ page }) => {
  await page.setContent(`
    <div data-testid="cart-summary">
      <span data-testid="cart-total">$120.50</span>
    </div>`);
  await expect(page.getByTestId('cart-total')).toHaveText('$120.50');
});
```

If your developers use a different attribute such as `data-qa` or `data-test`, configure it once:

```ts
// playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  use: {
    testIdAttribute: 'data-qa', // now getByTestId('cart-total') looks for data-qa="cart-total"
  },
});
```

Outside the runner (library scripts) use `selectors.setTestIdAttribute('data-qa')` before creating pages.

### When to use test IDs

| Use test IDs when | Avoid test IDs when |
|---|---|
| The text is translated (multi-language app) | A stable role + name already exists |
| Many identical buttons ("Edit" in every row) and no better container | You want the test to also verify the user-visible label |
| Canvas/charts/custom widgets without roles | Developers will not maintain them |
| Dynamic text (prices, dates) but stable element | – |

> [!INTERVIEW] "Our priority is role, then label, then text, and test IDs when the UI is translated or ambiguous. Test IDs are a contract between dev and QA – they are not affected by styling or copy changes. We configured `testIdAttribute: 'data-qa'` because that is what our front-end team already used."

## CSS selectors with page.locator()

`page.locator(selector)` accepts CSS (the default), XPath, and Playwright selector engines.

```ts
import { test, expect } from '@playwright/test';

test('css selectors', async ({ page }) => {
  await page.setContent(`
    <table class="orders">
      <tbody>
        <tr data-status="shipped"><td>INV-1</td><td>Shipped</td></tr>
        <tr data-status="pending"><td>INV-2</td><td>Pending</td></tr>
      </tbody>
    </table>
    <input name="email" type="email" />`);

  await expect(page.locator('table.orders tbody tr')).toHaveCount(2);
  await expect(page.locator('tr[data-status="pending"] td').first()).toHaveText('INV-2');
  await expect(page.locator('input[name="email"]')).toBeEmpty();
  await expect(page.locator('tr:has-text("INV-1") td:nth-child(2)')).toHaveText('Shipped');
});
```

> [!OUTPUT] Passes.

Useful CSS patterns:

| Pattern | Meaning |
|---|---|
| `#id`, `.class`, `tag` | Basic |
| `[name="email"]`, `[data-status^="pend"]`, `[href$=".pdf"]`, `[class*="btn"]` | Attribute equals / starts with / ends with / contains |
| `form > button` | Direct child |
| `ul li:nth-child(2)` | Positional |
| `:has-text("Shipped")` | Playwright pseudo-class: contains text |
| `:text("Shipped")`, `:text-is("Shipped")` | Playwright pseudo-classes: smallest element with text / exact text |
| `:has(> td.overdue)` | Element containing a match (CSS `:has`) |
| `:visible` | Playwright pseudo-class: only visible elements |

> [!NOTE] Playwright's CSS engine **pierces open shadow DOM** automatically, so `locator('my-widget button')` works for web components without special syntax. XPath does **not** pierce shadow roots.

## XPath – when and why not

```ts
import { test, expect } from '@playwright/test';

test('xpath for ancestor navigation', async ({ page }) => {
  await page.setContent(`
    <table>
      <tr><td>Alice</td><td><button>Edit</button></td></tr>
      <tr><td>Bob</td><td><button>Edit</button></td></tr>
    </table>`);

  // Starts with // so Playwright auto-detects XPath; "xpath=" prefix is explicit
  const bobRow = page.locator('xpath=//td[normalize-space()="Bob"]/..');
  await expect(bobRow.getByRole('button', { name: 'Edit' })).toBeVisible();

  // The modern equivalent without XPath:
  const bobRow2 = page.getByRole('row').filter({ hasText: 'Bob' });
  await expect(bobRow2.getByRole('button', { name: 'Edit' })).toBeVisible();
});
```

> [!OUTPUT] Passes. Both locators find Bob's row; the second one is shorter and does not depend on table structure.

Why XPath is discouraged in Playwright:

| Problem | Explanation |
|---|---|
| Brittle | Absolute paths like `/html/body/div[3]/div[2]/button` break with any layout change |
| Hard to read | `//div[contains(@class,'x')]/following-sibling::span[2]` is not reviewable |
| No shadow DOM | XPath cannot enter shadow roots, CSS and `getBy*` can |
| Implementation-coupled | Tests break on refactoring even though users see no change |
| Better tools exist | `filter({ has, hasText })`, chaining and `getByRole` replace 95% of XPath use cases |

When XPath is still acceptable:

- Walking **up** to a parent/ancestor (`xpath=..`) in a legacy DOM with no roles or test IDs.
- Matching complex text conditions in old server-rendered pages (e.g. JSP apps) where you cannot ask developers for changes.
- Migrating a Selenium suite quickly – then replace gradually.

> [!INTERVIEW] "I can write XPath – axes like `ancestor`, `following-sibling`, `contains()`, `normalize-space()` – but in Playwright I treat it as a last resort, because user-facing locators plus `filter()` are more readable and survive UI refactors. When I migrated our Selenium tests, I replaced XPath with `getByRole` and `filter`, and locator-related failures dropped noticeably."

## Other selector engines (good to recognise)

| Syntax | Meaning | Recommendation |
|---|---|---|
| `text=Login` | Legacy text engine | Use `getByText` |
| `id=username` | Matches `id` attribute | Use `#username` or a `getBy*` |
| `data-testid=cart` | Matches attribute directly | Use `getByTestId` |
| `css=button` | Explicit CSS | Same as `button` |
| `xpath=//button` | Explicit XPath | Last resort |
| `button >> nth=1` | Legacy chaining with `>>` | Use `.locator()` chaining and `.nth()` |
| `internal:role=button[name="Save"i]` | What `getByRole` compiles to (seen in traces) | Never write by hand |

Trace Viewer and error messages often show the `internal:` form – recognising it helps when reading reports.

## How to find good locators quickly

1. **UI mode → Pick locator** or **codegen** – click an element, get the best locator Playwright can produce.
2. **Inspector console** – during `--debug` or `page.pause()`, try `playwright.locator('...')` in the browser DevTools console to highlight matches.
3. **VS Code extension → Pick locator**.
4. **Accessibility tree in DevTools** – check the role and computed name of an element.
5. **`locator.highlight()`** – visually highlights matches while debugging.

## Question bank: locators and selectors

### Beginner

### Q1. What is a locator in Playwright?
A locator is an object that describes how to find element(s) on the page. It is lazy (no search until used), re-resolved on every action or assertion, and strict (actions fail when more than one element matches). Locators are created with `page.getByRole()`, `page.getByText()`, `page.locator()` and similar methods.

### Q2. Which locators does Playwright recommend?
User-facing ones: `getByRole`, `getByLabel`, `getByPlaceholder`, `getByText`, `getByAltText`, `getByTitle`, then `getByTestId`. CSS and XPath are allowed but discouraged because they depend on implementation details.

### Q3. How do you locate a button with text "Submit"?
`page.getByRole('button', { name: 'Submit' })`. Add `exact: true` if other buttons contain "Submit" in their names, such as "Submit and continue".

### Q4. What is the default attribute for getByTestId and how do you change it?
`data-testid`. Change it with `use: { testIdAttribute: 'data-qa' }` in `playwright.config.ts` (or `selectors.setTestIdAttribute()` in library mode).

### Q5. Is `getByText` case-sensitive?
Not by default: it matches a case-insensitive substring with normalised whitespace. With `{ exact: true }` it is case-sensitive and must match the whole text (after whitespace normalisation). A RegExp gives full control.

### Intermediate

### Q6. Why is `getByRole` preferred over CSS?
It reflects how users and assistive technologies see the page, so it survives styling and DOM refactors; it checks the element's semantic type (a `div` styled like a button will not match unless it has `role="button"`), and it makes the test double as an accessibility smoke test.

### Q7. How does Playwright compute the accessible name of a button?
From `aria-labelledby`, then `aria-label`, then the button's text content (and `title` as a fallback). That is why `<button aria-label="Close">X</button>` is found with `{ name: 'Close' }`.

### Q8. How would you locate an input that has no label, no placeholder and no test id?
First ask developers to add a label or test id (it is an accessibility bug too). Meanwhile use a stable CSS attribute such as `input[name="pincode"]`, or locate it relative to nearby text with `filter`/chaining, e.g. a form row that has text "PIN code" and then its `textbox`.

### Q9. When would you use `getByTestId` instead of `getByRole`?
When text is localised (the "Pay" button reads "Payer" in French), when many identical elements exist and no meaningful container separates them, for canvases or custom widgets without roles, or when text is dynamic. Otherwise role + name is better because it verifies user-visible behaviour.

### Q10. What is the difference between `:has-text()` and `:text-is()`?
`:has-text("Pay")` matches any element that contains "Pay" somewhere inside it (including parents such as `body`), case-insensitively. `:text-is("Pay")` matches the element whose own text is exactly "Pay". In modern code use `filter({ hasText })` and `getByText(..., { exact: true })` instead.

### Advanced

### Q11. Does Playwright work with shadow DOM?
Yes. All locators except XPath pierce **open** shadow roots automatically – no `shadowRoot` juggling like in Selenium. Closed shadow roots cannot be entered by any tool. If you need an element inside a closed root, ask developers or test through the component's public behaviour.

### Q12. What does `internal:role=button[name="Save"i]` mean in a trace?
It is the internal selector Playwright generates from `getByRole('button', { name: 'Save' })`. The trailing `i` means case-insensitive matching; `s` would mean exact (case-sensitive). You never write it, but you see it in traces and error logs.

### Q13. Why does `getByRole('textbox', { name: 'Password' })` fail on a password field?
`<input type="password">` does not have the `textbox` role in the accessibility tree (to avoid leaking secrets to assistive tech). Use `getByLabel('Password')` instead.

### Q14. How do `includeHidden` and visibility relate in `getByRole`?
By default, `getByRole` only matches elements that are part of the accessibility tree – elements hidden with `display:none`, `visibility:hidden` or `aria-hidden="true"` are excluded. `includeHidden: true` includes them, for example to assert that a hidden menu item exists.

### Scenario-based

### Q15. A product listing has 20 "Add to cart" buttons. How do you click the one for "Wireless Mouse"?
Scope to the product card first, then find the button: `page.getByRole('listitem').filter({ hasText: 'Wireless Mouse' }).getByRole('button', { name: 'Add to cart' })`. Avoid `nth(5)` because product order changes. Chapter 6 covers filtering in detail.

### Q16. Your app is translated into 5 languages and tests run against all of them. Which locator strategy do you use?
Either load the translation files and use `getByRole` with the localised name (best accessibility coverage), or use `getByTestId` for interactive elements so tests are language-independent. Many teams combine them: test IDs for actions, and per-locale snapshot or text checks for a few critical labels.

### Q17. Developers refuse to add test IDs. What do you do?
Use role, label and text locators – they need no developer changes. For the few ambiguous elements, scope by containers (`getByRole('dialog')`, `getByRole('row').filter(...)`). Also show developers that missing labels are accessibility defects – adding them helps both sides.

### Tricky

### Q18. `page.locator('button')` matches 3 buttons. Does creating the locator throw?
No. Creating a locator never throws because nothing is resolved. Only an **action** (like `click()`) or a single-element assertion on it throws a strict mode violation. `count()` or `toHaveCount(3)` work fine.

### Q19. Does `getByText('Save')` match a `<button>Save</button>`?
Yes, it matches any element whose text contains "Save", including buttons. But `getByRole('button', { name: 'Save' })` is preferred because it also verifies the element is a button and supports `aria-label`.

### Q20. What does `page.locator('//button')` do?
Playwright detects a selector starting with `//` (or `..`) as XPath, so it behaves like `xpath=//button`. Explicitly writing `xpath=` makes intent clearer.

### Frequently asked

### Q21. Rank these locators for a "Login" button: `#btn-17`, `//div[2]/button`, `getByRole('button', { name: 'Login' })`, `getByTestId('login-btn')`, `.btn.btn-primary`.
1) `getByRole('button', { name: 'Login' })` – user-facing and semantic; 2) `getByTestId('login-btn')` – stable contract; 3) `.btn.btn-primary` – styling classes change and are shared; 4) `#btn-17` – looks auto-generated; 5) `//div[2]/button` – positional and brittle.

### Q22. How do you handle elements whose IDs change on every page load, such as `input-3829`?
Never use the dynamic part. Use role/label/text locators; or CSS attribute selectors on the stable part: `[id^="input-"]` combined with something unique; or ask for a test id. Chapter 9 covers dynamic elements in depth.

> [!FOLLOWUP] Likely follow-ups: "What is strict mode?", "How do you select the 2nd matching element?", "How do you find a row containing a specific cell?" – all covered in the next chapter.
