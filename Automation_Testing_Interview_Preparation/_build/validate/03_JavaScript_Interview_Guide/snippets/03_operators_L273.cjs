const defaults = { browser: 'chromium', headless: true, retries: 1 };
const overrides = { headless: false };
console.log({ ...defaults, ...overrides });   // later keys win

const smoke = ['login', 'search'];
const regression = [...smoke, 'checkout', 'refund'];
console.log(regression);
console.log(Math.max(...[12, 99, 45]));
console.log([...'OTP']);
