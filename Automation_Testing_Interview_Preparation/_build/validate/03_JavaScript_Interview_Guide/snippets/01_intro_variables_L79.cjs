function checkCart() {
  if (true) {
    var itemsVar = 3;
    let itemsLet = 5;
    const itemsConst = 7;
  }
  console.log(itemsVar);              // var leaked out of the if-block
  console.log(typeof itemsLet);       // not visible here
  console.log(typeof itemsConst);     // not visible here
}
checkCart();
