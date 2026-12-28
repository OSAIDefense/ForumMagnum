'use client';
import { getZonedParts, zonedWallTimeToDate } from './dates';
import { useCurrentTime } from './TimeProvider';

export const DEFAULT_TIMEZONE = "GMT";

// eslint-disable-next-line no-barrel-files/no-barrel-files
export { useCurrentTime };

// Given a time of day (number of hours, 0-24), a day of the week (string or
// number 0-6), and a pair of timezones, convert the time/day to the new time
// zone.
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const WEEKDAY_NAMES: Record<string, number> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2,
  wednesday: 3, wed: 3, thursday: 4, thu: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
};

function parseDayOfWeek(dayOfWeek: string | number): number {
  if (typeof dayOfWeek === 'number') return dayOfWeek;
  return WEEKDAY_NAMES[dayOfWeek.toLowerCase()] ?? 0;
}

export const convertTimeOfWeekTimezone = (timeOfDay: number, dayOfWeek: string|number, fromTimezone: string, toTimezone: string) => {
  const nowParts = getZonedParts(new Date(), fromTimezone);
  const targetDay = parseDayOfWeek(dayOfWeek);
  const dayDelta = targetDay - nowParts.weekday;
  const shifted = new Date(Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day + dayDelta));
  const instant = zonedWallTimeToDate({
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: timeOfDay,
    minute: 0,
  }, fromTimezone);
  const targetParts = getZonedParts(instant, toTimezone);
  return {
    timeOfDay: targetParts.hour,
    dayOfWeek: WEEKDAYS[targetParts.weekday] as "Monday"|"Tuesday"|"Wednesday"|"Thursday"|"Friday"|"Saturday"|"Sunday"
  };
}

export function isInFuture(when: Date): boolean {
  return when > new Date();
}

/**
 * Convert from e.g. 1d to "1 day"
 */
export function relativeTimeToLongFormat(time: string): string {
  if (time === 'now') {
      return 'a few seconds';
  }

  const timeUnit = time.slice(time.search(/\D/));
  const timeValue = parseInt(time.slice(0, -1));

  switch(timeUnit) {
      case 's':
          return timeValue + ' second' + (timeValue > 1 ? 's' : '');
      case 'm':
          return timeValue + ' minute' + (timeValue > 1 ? 's' : '');
      case 'h':
          return timeValue + ' hour' + (timeValue > 1 ? 's' : '');
      case 'd':
          return timeValue + ' day' + (timeValue > 1 ? 's' : '');
      case 'mo':
          return timeValue + ' month' + (timeValue > 1 ? 's' : '');
      case 'y':
          return timeValue + ' year' + (timeValue > 1 ? 's' : '');
      default:
          return time;
  }
}
