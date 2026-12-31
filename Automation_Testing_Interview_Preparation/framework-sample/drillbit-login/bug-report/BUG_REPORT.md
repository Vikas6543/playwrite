# Login page bug report

- **Page:** https://test-b2c-365.drillbitplagiarismcheck.com/login
- **Date:** 30 December 2026
- **Tested on:** Windows 11, Chromium 161 (Playwright), 1280 × 720 window. Other browsers not tested.

| # | Bug | Suggested severity | Reproducible |
|---|---|---|---|
| 1 | First click on Sign In is ignored when the password is left empty | Medium | Always (5 of 5) |
| 2 | Rejected login once took 14.6 seconds | Low, needs investigation | Seen once, not reproduced |

---

## Bug 1: First click on Sign In is ignored when the password is left empty

### Steps to reproduce
1. Open the login page.
2. Enter `no.such.user@example.com` in **Username**.
3. Click inside **Password** and leave it empty.
4. Click **Sign In** once.

### Expected
The click is handled: the browser stops the submit and moves the cursor to the empty Password field.

### Actual
"Please enter password" appears, but the click on Sign In does nothing. The cursor does not move to Password. A second click works.

### Screenshots
Before the click:

![Before clicking Sign In](1-before-click.png)

After the first click. The button has moved down and Password is not focused:

![After the first click](2-after-first-click.png)

### Cause
Pressing the mouse button takes focus away from Password, which makes the error message appear. The message pushes Sign In down by 23 px (top edge from 335 px to 358 px) before the mouse button is released. The press lands on the button but the release lands on the form behind it, so the button never receives a click.

Recorded events: `mousedown` on the button, then `mouseup` and `click` on the form.

### Suggested fix
Always reserve space for the error message, so the button does not move. In Material UI, pass `helperText={error || ' '}` to the text field.

### Impact
The page seems unresponsive and the user has to click twice. Logging in after correcting the empty password is not affected; that was tested and works on the first click.

### Automated test
`login.spec.ts`: "Sign In reacts to the first click when the password was left empty". It fails now and should pass once this is fixed.

---

## Bug 2: Rejected login once took 14.6 seconds

### Steps used
1. Open the login page.
2. Enter `no.such.user@example.com` and any wrong password.
3. Click **Sign In** and time the response of `POST https://onlineuat.drillbitplagiarismcheck.com/auth/login`.

### Expected
A response within about 5 seconds. This limit is the tester's assumption; replace it with the team's own target if there is one.

### Actual
| Attempt | Status | Time |
|---|---|---|
| First attempt of the session | 400 | **14,603 ms** |
| 5 later attempts | 400 | 258 to 294 ms |

During the slow attempt the button showed its loading dots, and the error message appeared only after the response arrived. There is no screenshot of the slow attempt in this report.

### Possible cause
Not confirmed. The slow response was the first one, so the server may need time to start up after being idle.

### Suggested next step
Check the UAT server logs for `/auth/login` on 30 December 2026, around 12:49 IST, and repeat the test after the server has been idle.
