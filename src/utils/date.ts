/** YYYY-MM-DD in the device's local timezone — the user's notion of "today". */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Local date key `days` away from `date` (negative for the past). DST-safe. */
export function shiftDateKey(days: number, date: Date = new Date()): string {
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  return localDateKey(shifted);
}
