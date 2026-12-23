var leaked = 'yes';
let notLeaked = 'no';
console.log(globalThis.leaked, globalThis.notLeaked); // Node CommonJS: module scope
