function logAll(level, ...messages) {
  console.log(level, messages.length, messages.join(' | '));
}
logAll('INFO', 'start', 'login', 'done');

function legacy() {
  console.log(arguments.length, Array.isArray(arguments), Array.from(arguments));
}
legacy('a', 'b');
