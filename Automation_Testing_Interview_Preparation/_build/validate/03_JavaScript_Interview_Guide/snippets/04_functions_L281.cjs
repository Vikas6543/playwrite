const menu = {
  label: 'Root',
  children: [
    { label: 'Electronics', children: [{ label: 'Phones', children: [] }] },
    { label: 'Books', children: [] },
  ],
};
function collectLabels(node, depth = 0) {
  const lines = ['  '.repeat(depth) + node.label];
  for (const child of node.children) lines.push(...collectLabels(child, depth + 1));
  return lines;
}
console.log(collectLabels(menu).join('\n'));
