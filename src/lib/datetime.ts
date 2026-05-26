// Asia/Bangkok timezone helpers for VR Safety Training booking.
// Wraps date-fns-tz so route handlers don't need to import it directly.

import { format } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

export const BANGKOK_TZ = "Asia/Bangkok";

/**
 * Build a UTC Date from a Bangkok-local date (YYYY-MM-DD) and time (HH:MM).
 * Example: bangkokDateTimeToUtc('2026-05-27', '09:00') →
 *   Date representing 2026-05-27T02:00:00Z (Bangkok is UTC+7).
 */
export function bangkokDateTimeToUtc(dateISO: string, timeHHMM: string): Date {
  return fromZonedTime(`${dateISO}T${timeHHMM}:00`, BANGKOK_TZ);
}

/** YYYY-MM-DD for the date *as observed in Bangkok*. */
export function bangkokDateString(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return format(toZonedTime(d, BANGKOK_TZ), "yyyy-MM-dd");
}

/** HH:MM for the time *as observed in Bangkok*. */
export function bangkokTimeString(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return format(toZonedTime(d, BANGKOK_TZ), "HH:mm");
}

/** Inclusive start-of-day (Bangkok) → UTC instant. */
export function bangkokDayStartUtc(dateISO: string): Date {
  return bangkokDateTimeToUtc(dateISO, "00:00");
}

/** Exclusive end-of-day (Bangkok) → UTC instant (next day 00:00). */
export function bangkokDayEndUtc(dateISO: string): Date {
  const next = new Date(`${dateISO}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const nextISO = next.toISOString().slice(0, 10);
  return bangkokDateTimeToUtc(nextISO, "00:00");
}

/** Bangkok day-of-week for a UTC instant: 0=Sun..6=Sat. */
export function bangkokWeekday(iso: string | Date): number {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return toZonedTime(d, BANGKOK_TZ).getDay();
}

/** Add `mins` minutes to a Date, returning a new Date. */
export function addMinutes(d: Date, mins: number): Date {
  return new Date(d.getTime() + mins * 60_000);
}

/**
 * Enumerate every YYYY-MM-DD between two inclusive dates (Bangkok-local).
 * Returns strings, not Dates.
 */
export function enumerateDates(dateFrom: string, dateTo: string): string[] {
  const out: string[] = [];
  const start = new Date(`${dateFrom}T00:00:00Z`);
  const end = new Date(`${dateTo}T00:00:00Z`);
  if (start.getTime() > end.getTime()) return out;
  const cursor = new Date(start.getTime());
  while (cursor.getTime() <= end.getTime()) {
    out.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

/**
 * Bangkok-local day-of-week for a YYYY-MM-DD string (treated as Bangkok date).
 * Uses noon UTC to dodge any DST ambiguity (Thailand has no DST, but still
 * robust against future zone tweaks).
 */
export function weekdayForBangkokDate(dateISO: string): number {
  const noonUtc = new Date(`${dateISO}T12:00:00Z`);
  return bangkokWeekday(noonUtc);
}

/** True if hh:mm `a` is strictly before hh:mm `b`. */
export function timeBefore(a: string, b: string): boolean {
  return a < b;
}
