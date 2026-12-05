import { addCalendarDays, parseCutoff, zonedDateTimeUtc, zonedParts } from "@/lib/owner-digest/schedule";
import { RO_TIME_ZONE } from "@/lib/format/ro-datetime";

/**
 * Start (UTC instant) of the business day that `now` falls in. A business day
 * runs from the org's cutoff (default 04:00 Romania time) to the next cutoff,
 * so a sale at 01:30 still belongs to the previous evening's day.
 */
export function currentBusinessDayStartUtc(
  now: Date,
  businessDayCutoffTime?: string | null,
  timeZone: string = RO_TIME_ZONE,
): Date {
  const p = zonedParts(now, timeZone);
  const cutoff = parseCutoff(businessDayCutoffTime);
  const beforeCutoff = p.hour * 60 + p.minute < cutoff.hour * 60 + cutoff.minute;
  const day = beforeCutoff ? addCalendarDays(p.year, p.month, p.day, -1) : p;
  return zonedDateTimeUtc(day.year, day.month, day.day, cutoff.hour, cutoff.minute, timeZone);
}

/**
 * True when the open till session was opened in an earlier business day.
 *
 * Why this matters (production, 2026-12-03): a trial org rang 15 sales and ran
 * the fiscal Z report from the till, but never pressed "Închide casa". The
 * session stayed open, so the next day's sales would land in the 3 Dec session
 * and the till's "Raport Z" item stays disabled ("Raport Z efectuat") for the
 * whole session. Display-only signal: nothing here closes a session.
 */
export function isSessionFromEarlierBusinessDay(
  openedAt: string | Date | null | undefined,
  now: Date,
  businessDayCutoffTime?: string | null,
  timeZone: string = RO_TIME_ZONE,
): boolean {
  if (!openedAt) return false;
  const opened = openedAt instanceof Date ? openedAt : new Date(openedAt);
  if (Number.isNaN(opened.getTime())) return false;
  return opened.getTime() < currentBusinessDayStartUtc(now, businessDayCutoffTime, timeZone).getTime();
}
