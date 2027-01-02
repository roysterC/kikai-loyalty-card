export const DAY = 86_400_000;
/** The day in the UK, as a time that can be compared. */
export const midnight = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: "Europe/London" }));

export const longDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
export const dateAndTime = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

/** "today", "3 days ago", "5 weeks ago": how long since, the way someone would say it. */
export function ago(d: Date, now = new Date()): string {
  const days = Math.round((midnight(now) - midnight(d)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return days < 700 ? `${Math.round(days / 30.4)} months ago` : `${Math.round(days / 365)} years ago`;
}

/** "week", "10 days", "6 weeks": to follow "about every". */
export function every(days: number): string {
  const n = Math.max(1, Math.round(days));
  if (n < 14 && n !== 7) return n === 1 ? "day" : `${n} days`;
  const weeks = Math.round(n / 7);
  return weeks === 1 ? "week" : `${weeks} weeks`;
}

/** "today", "yesterday", "18 Jul": for a list, where the day itself is quicker to read. */
export function onDay(d: Date, now = new Date()): string {
  const days = Math.round((midnight(now) - midnight(d)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  // The year only matters once the same date could mean two of them.
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(days > 300 && { year: "numeric" }), timeZone: "Europe/London" });
}

export const clock = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
