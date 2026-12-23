// "Deux lundis": the same Monday, today and with the solutions in place.
// Weekly hours are spread over 5 working days; the leaving time moves earlier.
import { WORK_DAYS_PER_WEEK } from "./engine";

export const DAY_START = 9 * 60;
export const DEFAULT_LEAVE = 19 * 60;

/** "19:00" → 1140 minutes after midnight, or null. */
export function parseTime(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

export function formatTime(minutes: number): string {
  const m = Math.min(24 * 60 - 1, Math.max(0, Math.round(minutes)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export interface TwoMondays {
  lostPerDay: number;
  savedPerDay: number;
  leaveNow: number;
  leaveWith: number;
}

export function twoMondays(lostPerWeek: number, savedPerWeek: number, leaveNow: number): TwoMondays {
  const lostPerDay = lostPerWeek / WORK_DAYS_PER_WEEK;
  const savedPerDay = savedPerWeek / WORK_DAYS_PER_WEEK;
  const earlier = Math.round((leaveNow - savedPerDay * 60) / 5) * 5;
  return { lostPerDay, savedPerDay, leaveNow, leaveWith: Math.min(leaveNow, Math.max(DAY_START, earlier)) };
}
