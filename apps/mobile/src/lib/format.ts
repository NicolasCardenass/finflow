import { formatCents } from "@finflow/shared";

export const money = (cents: number) => formatCents(cents);

const dayFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const monthFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-11-05" → "Nov 5" */
export const formatDay = (isoDate: string) => dayFormat.format(new Date(`${isoDate}T00:00:00Z`));

/** "2026-11" → "November 2026" */
export const formatMonth = (month: string) => monthFormat.format(new Date(`${month}-01T00:00:00Z`));

export const currentMonth = (date = new Date()) => date.toISOString().slice(0, 7);
