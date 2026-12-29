// Takes a function
function withLogging(name, fn) {
  return (...args) => {
    console.log(`> ${name}(${args.join(', ')})`);
    const result = fn(...args);
    console.log(`< ${name} = ${result}`);
    return result;
  };
}
const applyDiscount = (price, pct) => price - (price * pct) / 100;
const loggedDiscount = withLogging('applyDiscount', applyDiscount);
loggedDiscount(200, 10);

// Returns a function (factory)
const makeValidator = (min, max) => (value) => value >= min && value <= max;
const isValidQty = makeValidator(1, 10);
console.log(isValidQty(5), isValidQty(11));
