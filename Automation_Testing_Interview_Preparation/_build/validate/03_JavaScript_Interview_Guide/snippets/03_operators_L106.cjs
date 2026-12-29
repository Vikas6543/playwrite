const config = { retries: 0, headless: false, baseURL: '' };

console.log(config.retries || 2);     // bug: 0 is falsy, so 2 wins
console.log(config.retries ?? 2);     // correct: keeps 0
console.log(config.headless || true); // bug: false is replaced
console.log(config.headless ?? true); // correct: keeps false
console.log(config.timeout ?? 30000); // missing -> default
console.log(config.baseURL ?? 'http://localhost:3000'); // '' is kept
