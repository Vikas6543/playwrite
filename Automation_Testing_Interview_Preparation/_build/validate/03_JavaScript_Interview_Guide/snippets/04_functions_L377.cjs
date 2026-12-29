function outer() {
  const inner = () => arguments[0];   // outer's arguments
  return inner('ignored');
}
console.log(outer('from outer'));
