/** Local calendar date as YYYY-MM-DD, optionally shifted by whole days. */
export function isoDay(date = new Date(), offsetDays = 0): string {
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(shifted.getDate())}`;
}

/** "05/11/2026" → "2026-11-05"; returns null for impossible dates. */
export function parseBrazilianDate(text: string): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

/** "2026-11-05" → "05/11/2026" */
export const toBrazilianDate = (iso: string) => iso.split("-").reverse().join("/");
