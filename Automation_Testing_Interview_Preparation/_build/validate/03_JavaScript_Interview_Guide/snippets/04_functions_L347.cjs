class Timer {
  constructor() {
    this.seconds = 0;
  }
  startRegular() {
    const self = this;
    return [1, 2].map(function () {
      return this === undefined ? 'this is undefined' : 'has this';
    });
  }
  startArrow() {
    return [1, 2].map(() => ++this.seconds);
  }
}
const t = new Timer();
console.log(t.startRegular());
console.log(t.startArrow());
