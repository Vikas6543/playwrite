/** Date helpers built on the standard Date API (UTC, so results never depend on the machine time zone). */

/** Format as YYYY-MM-DD (the format most booking/HR APIs expect). */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A new date `days` after `from` (negative values go back in time). */
export function addDays(from: Date, days: number): Date {
  const copy = new Date(from.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

/** Today + n days as YYYY-MM-DD: `futureDate(7)` -> next week. */
export const futureDate = (days: number, from: Date = new Date()): string => toIsoDate(addDays(from, days));

/** Whole days between two YYYY-MM-DD strings. */
export function daysBetween(start: string, end: string): number {
  const ms = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** Timestamp safe for file names: 2026-12-29T10-15-30. */
export const fileTimestamp = (date: Date = new Date()): string => date.toISOString().slice(0, 19).replace(/:/g, '-');
