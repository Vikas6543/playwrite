function login(user, password = 'Secret@123', remember = false) {
  return `${user} / ${password} / remember=${remember}`;
}
console.log(login('asha'));
console.log(login('ravi', undefined, true));   // undefined triggers the default
console.log(login('meena', null));             // null does NOT
