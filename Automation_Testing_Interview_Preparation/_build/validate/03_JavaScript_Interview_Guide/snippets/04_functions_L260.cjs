// Impure: depends on and mutates outer state
let total = 0;
function addToTotal(x) { total += x; return total; }

// Pure: everything comes from parameters, nothing outside changes
const sum = (items) => items.reduce((s, i) => s + i.price * i.qty, 0);
console.log(sum([{ price: 100, qty: 2 }, { price: 50, qty: 1 }]));
console.log(addToTotal(5), addToTotal(5));  // same input, different output
