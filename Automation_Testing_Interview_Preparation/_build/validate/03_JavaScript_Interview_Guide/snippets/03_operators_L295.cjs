class ApiError extends Error {}
const err = new ApiError('boom');
const user = { name: 'Ravi', role: undefined };

console.log(typeof err);
console.log(err instanceof ApiError, err instanceof Error);
console.log('role' in user, user.role !== undefined);
console.log('toString' in user);            // inherited properties count
console.log(Object.hasOwn(user, 'toString'));
