const counterModule = (function () {
  let count = 0;                   // private
  return { next: () => ++count };
})();
console.log(counterModule.next(), counterModule.next());

(async () => {
  const data = await Promise.resolve('async IIFE result');
  console.log(data);
})();
