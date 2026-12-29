const Person = (name) => { this.name = name; };
try {
  new Person('Asha');
} catch (e) {
  console.log(e.constructor.name + ': ' + e.message);
}
console.log(Person.prototype);
