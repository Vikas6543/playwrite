const options = { timeout: 0, retries: undefined, token: 'abc' };

options.timeout ||= 5000;   // 0 is falsy -> replaced
options.retries ??= 2;      // undefined -> assigned
options.token &&= 'Bearer ' + options.token;  // truthy -> transformed
options.headers ??= {};
options.headers['x-test'] ??= 'yes';

console.log(options);
