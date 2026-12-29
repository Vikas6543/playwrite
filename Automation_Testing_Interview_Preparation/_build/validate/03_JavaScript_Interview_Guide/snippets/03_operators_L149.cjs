const response = {
  data: { user: { name: 'Asha', addresses: [{ city: 'Pune' }] } },
};
const empty = { data: null };

console.log(response.data?.user?.name);
console.log(empty.data?.user?.name);
console.log(response.data.user.addresses?.[0]?.city);
console.log(response.data.user.addresses?.[5]?.city);
console.log(response.data.user.getAge?.());
console.log(empty.data?.user.name.first.deep); // short-circuits the whole chain
try {
  console.log(empty.data.user);
} catch (e) {
  console.log(e.constructor.name + ': ' + e.message);
}
console.log(empty.data?.user?.name ?? 'Unknown user');
