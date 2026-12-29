/**
 * Who has gone quiet. Until someone has been three times we go by how often
 * regulars usually come in; after that, by the middle one of their own gaps,
 * so one long holiday doesn't change it. Half as long again is overdue.
 */
const DAY = 86_400_000;
export const VISITS_TO_KNOW = 3;
const OVERDUE = 1.5;
/** Someone in every day isn't missing because of a weekend. */
const LEAST_DAYS = 7;

/** `visits` are the days they were stamped, oldest first. Null if they've never been. */
export function quietFrom(visits: Date[], usualGapDays: number): Date | null {
  const last = visits.at(-1);
  if (!last) return null;
  return new Date(last.getTime() + Math.max(LEAST_DAYS, OVERDUE * (ownGap(visits) ?? usualGapDays)) * DAY);
}

/** The middle gap between visits, in days, or null before we can tell. */
export function ownGap(visits: Date[]): number | null {
  if (visits.length < VISITS_TO_KNOW) return null;
  const gaps = visits.slice(1).map((v, i) => (v.getTime() - visits[i].getTime()) / DAY).sort((a, b) => a - b);
  const middle = gaps.length >> 1;
  return gaps.length % 2 ? gaps[middle] : (gaps[middle - 1] + gaps[middle]) / 2;
}
