function sum(a, b = a * 2, c = a + b) { return [a, b, c]; }
console.log(sum(1), sum(1, 1), sum(1, undefined, 0));
