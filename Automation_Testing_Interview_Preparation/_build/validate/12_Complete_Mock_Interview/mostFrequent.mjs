function mostFrequent(items) {
  if (items.length === 0) return undefined;
  const counts = new Map();
  let best = items[0];
  let bestCount = 0;
  for (const item of items) {
    const count = (counts.get(item) ?? 0) + 1;
    counts.set(item, count);
    if (count > bestCount) {          // strictly greater: the first to reach a count keeps the tie
      best = item;
      bestCount = count;
    }
  }
  return { value: best, count: bestCount };
}

console.log(mostFrequent(['chromium', 'firefox', 'chromium', 'webkit', 'firefox', 'chromium']));
console.log(mostFrequent([3, 1, 3, 1]));
console.log(mostFrequent([]));
