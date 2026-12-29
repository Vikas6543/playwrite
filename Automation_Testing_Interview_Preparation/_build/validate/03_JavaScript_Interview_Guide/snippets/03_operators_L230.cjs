const cache = {};
function getAuthToken() {
  console.log('logging in...');
  return 'tkn-123';
}
cache.token ??= getAuthToken();
cache.token ??= getAuthToken();   // not called again
console.log(cache.token);
