let counter = 0;
function makeOrder(id = ++counter, label = `ORDER-${id}`) {
  return label;
}
console.log(makeOrder(), makeOrder(), makeOrder(50));
