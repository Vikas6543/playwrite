const env = 'staging';
const baseURL = env === 'prod' ? 'https://shop.example.com' : `https://${env}.shop.example.com`;
console.log(baseURL);

const status = (code) => (code >= 500 ? 'server error' : code >= 400 ? 'client error' : 'ok');
console.log(status(200), '|', status(404), '|', status(503));
