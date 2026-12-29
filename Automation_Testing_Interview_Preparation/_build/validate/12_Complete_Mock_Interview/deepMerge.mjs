function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function deepMerge(target, source) {
  const result = { ...target };                       // never mutate the inputs
  for (const [key, srcVal] of Object.entries(source)) {
    const tgtVal = result[key];
    if (Array.isArray(tgtVal) && Array.isArray(srcVal)) {
      result[key] = [...new Set([...tgtVal, ...srcVal])]; // arrays rule: concat + de-duplicate
    } else if (isPlainObject(tgtVal) && isPlainObject(srcVal)) {
      result[key] = deepMerge(tgtVal, srcVal);          // recurse into nested objects
    } else {
      result[key] = srcVal;                             // primitives, null, type change: source wins
    }
  }
  return result;
}

const base = {
  baseURL: 'https://qa.shop.test',
  retries: 0,
  browsers: ['chromium'],
  use: { headless: true, viewport: { width: 1280, height: 720 } },
  tags: ['@smoke'],
};
const ciOverride = {
  retries: 2,
  browsers: ['chromium', 'firefox'],
  use: { viewport: { width: 1920 } },
  tags: ['@regression'],
};

const merged = deepMerge(base, ciOverride);
console.log(JSON.stringify(merged));
console.log(base.use.viewport.width, base.browsers.length); // inputs unchanged
