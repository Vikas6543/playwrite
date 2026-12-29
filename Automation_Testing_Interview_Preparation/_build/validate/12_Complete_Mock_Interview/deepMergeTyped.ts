type PlainObject = Record<string, unknown>;

function isPlainObject(value: unknown): value is PlainObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function deepMerge<T extends PlainObject, S extends PlainObject>(target: T, source: S): T & S {
  const result: PlainObject = { ...target };
  for (const [key, srcVal] of Object.entries(source)) {
    const tgtVal = result[key];
    if (Array.isArray(tgtVal) && Array.isArray(srcVal)) {
      result[key] = [...new Set([...tgtVal, ...srcVal])];
    } else if (isPlainObject(tgtVal) && isPlainObject(srcVal)) {
      result[key] = deepMerge(tgtVal, srcVal);
    } else {
      result[key] = srcVal;
    }
  }
  return result as T & S;
}
const m = deepMerge({ a: 1, list: [1, 2] }, { b: 'x', list: [2, 3] });
console.log(m.a, m.b, m.list);
