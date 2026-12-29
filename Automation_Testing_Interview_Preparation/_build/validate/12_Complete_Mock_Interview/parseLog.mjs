const log = `2026-12-01T10:00:01Z [INFO] AuthService: user login ok
2026-12-01T10:00:02Z [ERROR] PaymentService: gateway timeout
2026-12-01T10:00:03Z [WARN] CartService: price cache miss
this line is garbage
2026-12-01T10:00:04Z [ERROR] PaymentService: card declined
2026-12-01T10:00:05Z [INFO] AuthService: token refreshed

2026-12-01T10:00:06Z [ERROR] AuthService: invalid password`;

function parseLog(text) {
  const linePattern = /^(\S+)\s+\[(INFO|WARN|ERROR|DEBUG)\]\s+(\w+):\s+(.*)$/;
  const byLevel = {};
  const errorsByService = {};
  let skipped = 0;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '') continue;
    const match = linePattern.exec(line);
    if (!match) { skipped++; continue; }
    const [, , level, service] = match;
    byLevel[level] = (byLevel[level] ?? 0) + 1;
    if (level === 'ERROR') {
      errorsByService[service] = (errorsByService[service] ?? 0) + 1;
    }
  }
  return { byLevel, errorsByService, skipped };
}

console.log(JSON.stringify(parseLog(log)));
