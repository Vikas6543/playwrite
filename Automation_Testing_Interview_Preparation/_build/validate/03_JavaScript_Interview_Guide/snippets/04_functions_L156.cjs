function createUser({ name, role = 'customer', country = 'IN', verified = true } = {}) {
  return { name, role, country, verified };
}
console.log(createUser({ name: 'Asha', role: 'admin' }));
console.log(createUser());
