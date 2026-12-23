function printEnv() {
  return env;       // fine if called after line 'let env' ran
}
let env = 'staging';
console.log(printEnv());
