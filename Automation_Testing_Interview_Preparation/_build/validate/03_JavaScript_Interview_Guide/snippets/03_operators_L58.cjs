console.log('admin' || 'guest');
console.log('' || 'guest');
console.log(0 || 30000);
console.log(null && 'never evaluated');
console.log('token' && 'Bearer token');
console.log(1 && 2 && 3);
console.log(0 || null || '');
console.log(!!'false');

function log(msg) { console.log('called:', msg); return msg; }
false && log('A');      // skipped
true || log('B');       // skipped
true && log('C');       // runs
