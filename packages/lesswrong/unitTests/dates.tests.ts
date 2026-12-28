import {
  addTime,
  calendarDayDiff,
  diffInUnit,
  durationToDays,
  durationToHours,
  durationToMs,
  endOf,
  formatCalendarDate,
  formatDate,
  formatOffsetString,
  formatRelativeDuration,
  getOrdinalDay,
  getTimeZoneName,
  getTimeZoneOffsetMinutes,
  getZonedParts,
  isAfterPeriod,
  isBeforePeriod,
  isSameOrAfter,
  isSamePeriod,
  isValidCalendarDay,
  isValidDate,
  minDate,
  parseDateInTimeZone,
  parseMonthName,
  parseStrictDateString,
  startOf,
  subtractTime,
  toUtcIsoDateTimeString,
  zonedWallTimeToDate,
} from '../lib/utils/dates';
import { formatRelative } from '../lib/utils/timeFormat';

describe('formatDate', () => {
  const winterInstant = new Date('2026-01-15T18:30:05.042Z');
  const summerInstant = new Date('2026-07-15T03:05:09.123Z');

  it('formats all repository format strings in UTC', () => {
    expect(formatDate(winterInstant, 'YYYY-MM-DD', 'UTC')).toBe('2026-01-15');
    expect(formatDate(winterInstant, 'YYYY-MM-DD HH:mm:ss', 'UTC')).toBe('2026-01-15 18:30:05');
    expect(formatDate(winterInstant, 'YYYY-MM', 'UTC')).toBe('2026-01');
    expect(formatDate(winterInstant, 'YYYY', 'UTC')).toBe('2026');
    expect(formatDate(winterInstant, 'MMM Do', 'UTC')).toBe('Jan 15th');
    expect(formatDate(winterInstant, 'YYYY MMM Do', 'UTC')).toBe('2026 Jan 15th');
    expect(formatDate(winterInstant, 'Do MMM YYYY', 'UTC')).toBe('15th Jan 2026');
    expect(formatDate(winterInstant, 'MMM Do YYYY', 'UTC')).toBe('Jan 15th 2026');
    expect(formatDate(winterInstant, 'MMM Do YYYY z', 'UTC')).toBe('Jan 15th 2026 UTC');
    expect(formatDate(winterInstant, 'MMM D', 'UTC')).toBe('Jan 15');
    expect(formatDate(winterInstant, 'MMM D, YYYY', 'UTC')).toBe('Jan 15, 2026');
    expect(formatDate(winterInstant, 'MMM DD YYYY', 'UTC')).toBe('Jan 15 2026');
    expect(formatDate(winterInstant, 'MMM DD', 'UTC')).toBe('Jan 15');
    expect(formatDate(winterInstant, 'MMM DD, YYYY', 'UTC')).toBe('Jan 15, 2026');
    expect(formatDate(winterInstant, 'MMMM Do YYYY', 'UTC')).toBe('January 15th 2026');
    expect(formatDate(winterInstant, 'MMMM YYYY', 'UTC')).toBe('January 2026');
    expect(formatDate(winterInstant, 'MMMM Do', 'UTC')).toBe('January 15th');
    expect(formatDate(winterInstant, 'MMMM D, YYYY', 'UTC')).toBe('January 15, 2026');
    expect(formatDate(winterInstant, 'MMMM DD, YYYY, h:mm A', 'UTC')).toBe('January 15, 2026, 6:30 PM');
    expect(formatDate(winterInstant, 'ddd, MMM D', 'UTC')).toBe('Thu, Jan 15');
    expect(formatDate(winterInstant, 'ddd MMM D', 'UTC')).toBe('Thu Jan 15');
    expect(formatDate(winterInstant, 'ddd, MMM Do YYYY', 'UTC')).toBe('Thu, Jan 15th 2026');
    expect(formatDate(winterInstant, 'dddd, MMMM Do YYYY', 'UTC')).toBe('Thursday, January 15th 2026');
    expect(formatDate(winterInstant, 'dddd, MMMM D, h:mm A', 'UTC')).toBe('Thursday, January 15, 6:30 PM');
    expect(formatDate(winterInstant, 'dddd Do MMMM', 'UTC')).toBe('Thursday 15th January');
    expect(formatDate(winterInstant, 'dddd Do MMMM YYYY', 'UTC')).toBe('Thursday 15th January 2026');
    expect(formatDate(winterInstant, 'DD MMM', 'UTC')).toBe('15 Jan');
    expect(formatDate(winterInstant, 'DD MMM YYYY', 'UTC')).toBe('15 Jan 2026');
    expect(formatDate(winterInstant, 'dddd', 'UTC')).toBe('Thursday');
    expect(formatDate(winterInstant, 'MMM D, h:mm A', 'UTC')).toBe('Jan 15, 6:30 PM');
    expect(formatDate(winterInstant, 'MMM D h:mm a', 'UTC')).toBe('Jan 15 6:30 pm');
    expect(formatDate(winterInstant, 'h:mm A', 'UTC')).toBe('6:30 PM');
    expect(formatDate(winterInstant, 'h:mm a', 'UTC')).toBe('6:30 pm');
    expect(formatDate(winterInstant, 'h:mm a z', 'UTC')).toBe('6:30 pm UTC');
    expect(formatDate(winterInstant, 'h:mm', 'UTC')).toBe('6:30');
    expect(formatDate(winterInstant, 'A', 'UTC')).toBe('PM');
    expect(formatDate(winterInstant, 'z', 'UTC')).toBe('UTC');
    expect(formatDate(winterInstant, 'z', 'GMT')).toBe('GMT');
    expect(formatDate(winterInstant, 'LLL z', 'UTC')).toBe('January 15, 2026 6:30 PM UTC');
    expect(formatDate(winterInstant, 'LLL z', 'GMT')).toBe('January 15, 2026 6:30 PM GMT');
    expect(formatDate(winterInstant, 'HH:mm:ss.SSS', 'UTC')).toBe('18:30:05.042');
    expect(formatDate(winterInstant, '[UTC]ZZ', 'UTC')).toBe('UTC+0000');
    expect(formatDate(winterInstant, undefined, 'UTC')).toBe('2026-01-15T18:30:05Z');
    expect(toUtcIsoDateTimeString(winterInstant)).toBe('2026-01-15 18:30:05');
  });

  it('formats dates across two different timezones (America/New_York vs Asia/Shanghai)', () => {
    expect(formatDate(winterInstant, 'LLL z', 'America/New_York')).toBe('January 15, 2026 1:30 PM EST');
    expect(formatDate(winterInstant, 'LLL z', 'Asia/Shanghai')).toBe('January 16, 2026 2:30 AM GMT+8');
    expect(formatDate(winterInstant, 'YYYY-MM-DD', 'America/New_York')).toBe('2026-01-15');
    expect(formatDate(winterInstant, 'YYYY-MM-DD', 'Asia/Shanghai')).toBe('2026-01-16');
    expect(formatDate(winterInstant, '[UTC]ZZ', 'America/New_York')).toBe('UTC-0500');
    expect(formatDate(winterInstant, '[UTC]ZZ', 'Asia/Shanghai')).toBe('UTC+0800');
    expect(formatDate(summerInstant, 'YYYY-MM-DD HH:mm:ss z', 'America/New_York')).toBe('2026-07-14 23:05:09 EDT');
    expect(formatDate(summerInstant, 'YYYY-MM-DD HH:mm:ss z', 'Asia/Shanghai')).toBe('2026-07-15 11:05:09 GMT+8');
    expect(formatDate(summerInstant, 'MMM D', 'America/New_York')).toBe('Jul 14');
    expect(formatDate(summerInstant, 'MMM D', 'Asia/Shanghai')).toBe('Jul 15');
    expect(formatDate(summerInstant, undefined, 'America/New_York')).toBe('2026-07-14T23:05:09-04:00');
  });

  it('handles 12-hour midnight and noon boundaries', () => {
    expect(formatDate('2026-01-15T00:05:00Z', 'h:mm A', 'UTC')).toBe('12:05 AM');
    expect(formatDate('2026-01-15T12:05:00Z', 'h:mm A', 'UTC')).toBe('12:05 PM');
    expect(formatDate('2026-01-15T00:00:00Z', 'HH:mm:ss', 'UTC')).toBe('00:00:00');
  });

  it('handles all ordinal day suffixes', () => {
    expect(getOrdinalDay(1)).toBe('1st');
    expect(getOrdinalDay(2)).toBe('2nd');
    expect(getOrdinalDay(3)).toBe('3rd');
    expect(getOrdinalDay(4)).toBe('4th');
    expect(getOrdinalDay(11)).toBe('11th');
    expect(getOrdinalDay(12)).toBe('12th');
    expect(getOrdinalDay(13)).toBe('13th');
    expect(getOrdinalDay(21)).toBe('21st');
    expect(getOrdinalDay(22)).toBe('22nd');
    expect(getOrdinalDay(23)).toBe('23rd');
    expect(getOrdinalDay(31)).toBe('31st');
  });

  it('returns Invalid date for unparseable input', () => {
    expect(formatDate('not-a-date', 'YYYY-MM-DD', 'UTC')).toBe('Invalid date');
    expect(isValidDate('not-a-date')).toBe(false);
    expect(isValidDate(null)).toBe(false);
    expect(isValidDate(winterInstant)).toBe(true);
  });
});

describe('DST transitions and timezone helpers', () => {
  it('tracks offset changes across spring-forward and fall-back in America/New_York', () => {
    // 2026-03-08 02:00 EST -> 03:00 EDT
    const beforeSpring = new Date('2026-03-08T06:59:00Z');
    const afterSpring = new Date('2026-03-08T07:01:00Z');
    expect(getTimeZoneOffsetMinutes(beforeSpring, 'America/New_York')).toBe(-300);
    expect(getTimeZoneOffsetMinutes(afterSpring, 'America/New_York')).toBe(-240);
    expect(getTimeZoneName(beforeSpring, 'America/New_York')).toBe('EST');
    expect(getTimeZoneName(afterSpring, 'America/New_York')).toBe('EDT');

    // 2026-11-01 02:00 EDT -> 01:00 EST
    const beforeFall = new Date('2026-11-01T05:59:00Z');
    const afterFall = new Date('2026-11-01T06:01:00Z');
    expect(getTimeZoneOffsetMinutes(beforeFall, 'America/New_York')).toBe(-240);
    expect(getTimeZoneOffsetMinutes(afterFall, 'America/New_York')).toBe(-300);
    expect(formatOffsetString(-300, true)).toBe('-05:00');
    expect(formatOffsetString(480, false)).toBe('+0800');
  });

  it('keeps wall-clock time when adding days across DST transitions', () => {
    // 9:30 AM PST on March 7, 2026 -> +1 day -> 9:30 AM PDT on March 8, 2026 (23 hours elapsed)
    const mar7 = zonedWallTimeToDate({ year: 2026, month: 3, day: 7, hour: 9, minute: 30 }, 'America/Los_Angeles');
    const mar8 = addTime(mar7, 1, 'day', 'America/Los_Angeles');
    const parts = getZonedParts(mar8, 'America/Los_Angeles');
    expect(parts.day).toBe(8);
    expect(parts.hour).toBe(9);
    expect(parts.minute).toBe(30);
    expect((mar8.getTime() - mar7.getTime()) / (60 * 60 * 1000)).toBe(23);

    // 9:30 AM PDT on Oct 31, 2026 -> +1 day -> 9:30 AM PST on Nov 1, 2026 (25 hours elapsed)
    const oct31 = zonedWallTimeToDate({ year: 2026, month: 10, day: 31, hour: 9, minute: 30 }, 'America/Los_Angeles');
    const nov1 = addTime(oct31, 1, 'day', 'America/Los_Angeles');
    const partsNov = getZonedParts(nov1, 'America/Los_Angeles');
    expect(partsNov.month).toBe(11);
    expect(partsNov.day).toBe(1);
    expect(partsNov.hour).toBe(9);
    expect(partsNov.minute).toBe(30);
    expect((nov1.getTime() - oct31.getTime()) / (60 * 60 * 1000)).toBe(25);
  });

  it('computes startOf and endOf accurately in local timezones across DST', () => {
    const springDay = new Date('2026-03-08T15:00:00Z');
    const s = startOf(springDay, 'day', 'America/New_York');
    const e = endOf(springDay, 'day', 'America/New_York');
    expect(formatDate(s, 'YYYY-MM-DD HH:mm:ss z', 'America/New_York')).toBe('2026-03-08 00:00:00 EST');
    expect(formatDate(e, 'YYYY-MM-DD HH:mm:ss z', 'America/New_York')).toBe('2026-03-08 23:59:59 EDT');
    expect(e.getTime() - s.getTime()).toBe((23 * 60 * 60 * 1000) - 1);

    // Same instant in Asia/Shanghai is still 2026-03-08 23:00
    const sShanghai = startOf(springDay, 'day', 'Asia/Shanghai');
    expect(formatDate(sShanghai, 'YYYY-MM-DD HH:mm:ss', 'Asia/Shanghai')).toBe('2026-03-08 00:00:00');
  });

  it('clamps month/year arithmetic on end-of-month and leap days', () => {
    expect(formatDate(addTime('2024-01-31T00:00:00Z', 1, 'month', 'UTC'), 'YYYY-MM-DD', 'UTC')).toBe('2024-02-29');
    expect(formatDate(addTime('2025-01-31T00:00:00Z', 1, 'month', 'UTC'), 'YYYY-MM-DD', 'UTC')).toBe('2025-02-28');
    expect(formatDate(subtractTime('2024-02-29T00:00:00Z', 1, 'year', 'UTC'), 'YYYY-MM-DD', 'UTC')).toBe('2023-02-28');
    expect(formatDate(startOf('2026-01-15T12:00:00Z', 'week', 'UTC'), 'YYYY-MM-DD', 'UTC')).toBe('2026-01-11');
  });
});

describe('parsing and calendar formatting', () => {
  it('strictly parses accepted date formats and rejects invalid dates', () => {
    expect(parseStrictDateString('2024-02-29', ['YYYY-MM-DD'])?.toISOString()).toBe('2024-02-29T00:00:00.000Z');
    expect(parseStrictDateString('2023-02-29', ['YYYY-MM-DD'])).toBeNull();
    expect(parseStrictDateString('2023-13-01', ['YYYY-MM-DD'])).toBeNull();
    expect(parseStrictDateString('01/01/2019', ['YYYY-MM-DD'])).toBeNull();
    expect(parseStrictDateString('2026-1-5', ['YYYY-MM-DD', 'YYYY-M-D'])?.toISOString()).toBe('2026-01-05T00:00:00.000Z');
    expect(parseStrictDateString('2026-03', ['YYYY-MM'])?.toISOString()).toBe('2026-03-01T00:00:00.000Z');
    expect(parseStrictDateString('2026-03-15T12:30:00Z', ['YYYY-MM-DDTHH:mm:ssZ'])?.toISOString()).toBe('2026-03-15T12:30:00.000Z');
    expect(parseStrictDateString('2026-03-15T12:30:00.123Z', ['YYYY-MM-DDTHH:mm:ss.SSSZ'])?.toISOString()).toBe('2026-03-15T12:30:00.123Z');
    expect(isValidCalendarDay(2024, 2, 29)).toBe(true);
    expect(isValidCalendarDay(2025, 2, 29)).toBe(false);
    expect(parseMonthName('Aug')).toBe(8);
    expect(parseMonthName('xyz')).toBeNull();
  });

  it('interprets date-only strings in the requested timezone', () => {
    const ny = parseDateInTimeZone('2026-01-15', 'America/New_York');
    const sh = parseDateInTimeZone('2026-01-15', 'Asia/Shanghai');
    expect(ny.toISOString()).toBe('2026-01-15T05:00:00.000Z');
    expect(sh.toISOString()).toBe('2026-01-14T16:00:00.000Z');
  });

  it('formats calendar dates accurately relative to now in timezone', () => {
    const now = new Date('2026-01-15T12:00:00Z');
    expect(calendarDayDiff('2026-01-15T23:00:00Z', now, 'UTC')).toBe(0);
    expect(calendarDayDiff('2026-01-15T23:00:00Z', now, 'Asia/Shanghai')).toBe(1);
    expect(formatCalendarDate('2026-01-15T18:30:00Z', now, 'UTC')).toBe('Today at 6:30 PM');
    expect(formatCalendarDate('2026-01-16T09:00:00Z', now, 'UTC')).toBe('Tomorrow at 9:00 AM');
    expect(formatCalendarDate('2026-01-14T09:00:00Z', now, 'UTC')).toBe('Yesterday at 9:00 AM');
    expect(formatCalendarDate('2026-01-18T14:00:00Z', now, 'UTC')).toBe('Sunday at 2:00 PM');
    expect(formatCalendarDate('2026-01-12T14:00:00Z', now, 'UTC')).toBe('Last Monday at 2:00 PM');
    expect(formatCalendarDate('2026-02-15T14:00:00Z', now, 'UTC')).toBe('02/15/2026');
    expect(formatCalendarDate('2026-01-15T23:00:00Z', now, 'Asia/Shanghai', { nextDay: '[Tomorrow]' })).toBe('Tomorrow');
  });
});

describe('diffs, durations, comparisons, and relative times', () => {
  it('computes diffs and durations consistently', () => {
    expect(diffInUnit('2026-01-03T00:00:00Z', '2026-01-01T00:00:00Z', 'days')).toBe(2);
    expect(diffInUnit('2026-03-01T00:00:00Z', '2026-01-01T00:00:00Z', 'month', true)).toBe(2);
    expect(diffInUnit('2026-01-15T00:00:00Z', '2026-01-01T00:00:00Z', 'week', true)).toBe(2);
    expect(diffInUnit('2026-01-02T00:00:00Z', '2026-01-15T00:00:00Z', 'week', true)).toBeCloseTo(-13 / 7);
    expect(durationToHours(1, 'months')).toBe(720);
    expect(durationToHours(1, 'years')).toBe(8760);
    expect(durationToHours(2, 'weeks')).toBe(336);
    expect(durationToDays(48, 'hours')).toBe(2);
    expect(durationToMs(5, 'minutes')).toBe(5 * 60 * 1000);
    expect(minDate([new Date('2026-02-01Z'), new Date('2026-01-01Z'), new Date('2026-03-01Z')]).toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });

  it('compares periods in timezones', () => {
    const a = new Date('2026-01-15T20:00:00Z');
    const b = new Date('2026-01-15T22:00:00Z');
    expect(isSamePeriod(a, b, 'day', 'UTC')).toBe(true);
    expect(isSamePeriod(a, new Date('2026-01-16T02:00:00Z'), 'day', 'America/New_York')).toBe(true);
    expect(isSamePeriod(new Date('2026-01-15T15:00:00Z'), new Date('2026-01-15T17:00:00Z'), 'day', 'Asia/Shanghai')).toBe(false);
    expect(isSamePeriod(new Date('2026-01-15T15:00:00Z'), new Date('2026-01-15T17:00:00Z'), 'day', 'UTC')).toBe(true);
    expect(isBeforePeriod('2026-01-14T23:59:59Z', '2026-01-15T00:00:00Z', 'day', 'UTC')).toBe(true);
    expect(isAfterPeriod('2026-01-16T00:00:00Z', '2026-01-15T23:59:59Z', 'day', 'UTC')).toBe(true);
    expect(isSameOrAfter('2026-01-15T00:00:00Z', '2026-01-15T00:00:00Z')).toBe(true);
  });

  it('formats compact relative times and second-precision durations', () => {
    const now = new Date('2026-01-15T12:00:00Z');
    expect(formatRelative(new Date(now.getTime() - (10 * 1000)), now)).toBe('now');
    expect(formatRelative(new Date(now.getTime() - (2 * 60 * 1000)), now)).toBe('2m');
    expect(formatRelative(new Date(now.getTime() - (3 * 60 * 60 * 1000)), now, true)).toBe('3h ago');
    expect(formatRelative(new Date(now.getTime() - (5 * 24 * 60 * 60 * 1000)), now)).toBe('5d');
    expect(formatRelative(new Date(now.getTime() - (60 * 24 * 60 * 60 * 1000)), now)).toBe('2mo');
    expect(formatRelative(new Date(now.getTime() - (730 * 24 * 60 * 60 * 1000)), now)).toBe('2y');

    expect(formatRelativeDuration(new Date(now.getTime() + (5 * 1000)), now)).toBe('5s');
    expect(formatRelativeDuration(new Date(now.getTime() + (42 * 1000)), now)).toBe('42s');
    expect(formatRelativeDuration(new Date(now.getTime() + (44 * 1000)), now)).toBe('44s');
    expect(formatRelativeDuration(new Date(now.getTime() + (45 * 1000)), now)).toBe('1m');
    expect(formatRelativeDuration(new Date(now.getTime() + (90 * 1000)), now)).toBe('2m');
  });
});
