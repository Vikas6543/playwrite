class LoginPage {
  constructor(name) { this.name = name; }
  submitMethod() { return `${this?.name} submit (method)`; }
  submitField = () => `${this.name} submit (field)`;
}
const lp = new LoginPage('LoginPage');
const { submitMethod, submitField } = lp;          // detached from the object
console.log(submitField());
try {
  console.log(submitMethod());
} catch (e) {
  console.log(e.message);
}
console.log(submitMethod.call(lp));
