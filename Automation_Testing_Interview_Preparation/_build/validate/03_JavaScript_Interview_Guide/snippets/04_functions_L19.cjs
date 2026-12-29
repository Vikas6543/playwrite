// 1. Function declaration: hoisted with its body
function add(a, b) {
  return a + b;
}

// 2. Function expression: value assigned to a variable
const multiply = function (a, b) {
  return a * b;
};

// 3. Named function expression: name visible only inside (useful for recursion and stack traces)
const factorial = function fact(n) {
  return n <= 1 ? 1 : n * fact(n - 1);
};

// 4. Arrow function (ES2015)
const square = (n) => n * n;

// 5. Method shorthand in an object
const cart = {
  items: [10, 20],
  total() {
    return this.items.reduce((s, x) => s + x, 0);
  },
};

// 6. Function constructor (avoid: like eval)
const sub = new Function('a', 'b', 'return a - b');

console.log(add(2, 3), multiply(2, 3), factorial(5), square(4), cart.total(), sub(9, 4));
console.log(typeof fact);
