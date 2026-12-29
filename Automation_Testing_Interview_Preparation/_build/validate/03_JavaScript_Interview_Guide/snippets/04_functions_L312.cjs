const noParams = () => 'hi';
const oneParam = (x) => x * 2;          // parentheses optional for one param: x => x * 2
const many = (a, b) => a + b;
const block = (a, b) => {
  const s = a + b;
  return s;                              // block body needs explicit return
};
const objectLiteral = (id) => ({ id, status: 'NEW' }); // wrap object in ( )
const wrong = (id) => { id };            // block with a label-less expression, returns undefined

console.log(noParams(), oneParam(4), many(1, 2), block(3, 4));
console.log(objectLiteral(7), wrong(7));
