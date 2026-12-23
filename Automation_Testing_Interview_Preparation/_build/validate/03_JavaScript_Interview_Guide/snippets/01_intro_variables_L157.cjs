var browser = 'chromium';
var browser = 'firefox';      // allowed, silently overwrites
console.log(browser);

let retries = 1;
retries = 2;                  // reassignment allowed
console.log(retries);

const user = { name: 'Asha' };
user.name = 'Ravi';           // mutation allowed: binding is constant, object is not
console.log(user.name);

try {
  eval('const x = 1; x = 2;');
} catch (e) {
  console.log(e.constructor.name, '-', e.message);
}
