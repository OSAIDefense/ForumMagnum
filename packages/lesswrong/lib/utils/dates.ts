export type DateInput = Date | string | number;

export type DateUnit =
  | 'millisecond' | 'milliseconds' | 'ms'
  | 'second' | 'seconds' | 's'
  | 'minute' | 'minutes' | 'm'
  | 'hour' | 'hours' | 'h'
  | 'day' | 'days' | 'd'
  | 'week' | 'weeks' | 'w'
  | 'month' | 'months' | 'M'
  | 'year' | 'years' | 'y';

export type DateBlockUnit =
  | 'day' | 'days'
  | 'week' | 'weeks'
  | 'month' | 'months'
  | 'year' | 'years';

export type PeriodUnit = 'hour' | 'hours' | 'day' | 'days' | 'week' | 'weeks' | 'month' | 'months' | 'year' | 'years';

export interface ZonedDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  millisecond: number; // 0-999
  weekday: number; // 0 (Sunday) - 6 (Saturday)
}

export interface CalendarFormats {
  sameDay?: string;
  nextDay?: string;
  nextWeek?: string;
  lastDay?: string;
  lastWeek?: string;
  sameElse?: string;
}

const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const MS_PER_WEEK = 7 * MS_PER_DAY;
const AVERAGE_DAYS_PER_MONTH = 365.2425 / 12;
const AVERAGE_DAYS_PER_YEAR = 365.2425;

const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;
const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

const MONTH_INDEX: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

const DEFAULT_CALENDAR_FORMATS: Required<CalendarFormats> = {
  sameDay: '[Today at] LT',
  nextDay: '[Tomorrow at] LT',
  nextWeek: 'dddd [at] LT',
  lastDay: '[Yesterday at] LT',
  lastWeek: '[Last] dddd [at] LT',
  sameElse: 'L',
};

const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();
const tzNameFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    });
    partsFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function getTzNameFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = tzNameFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    });
    tzNameFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function isUtcTimeZone(timeZone: string): boolean {
  return timeZone === 'UTC' || timeZone === 'GMT' || timeZone === 'Etc/UTC' || timeZone === 'Etc/GMT';
}

function pad2(n: number): string {
  return String(Math.trunc(n)).padStart(2, '0');
}

function pad3(n: number): string {
  return String(Math.trunc(n)).padStart(3, '0');
}

function pad4(n: number): string {
  return String(Math.trunc(n)).padStart(4, '0');
}

export function getOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1: return `${day}st`;
    case 2: return `${day}nd`;
    case 3: return `${day}rd`;
    default: return `${day}th`;
  }
}

export function toDate(input: DateInput): Date {
  return input instanceof Date ? new Date(input.getTime()) : new Date(input);
}

export function isValidDate(input: DateInput | null | undefined): boolean {
  if (input === null || input === undefined) return false;
  return !Number.isNaN(toDate(input).getTime());
}

export function getLocalTimeZone(): string {
  // eslint-disable-next-line babel/new-cap
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function getZonedParts(input: DateInput, timeZone = 'UTC'): ZonedDateParts {
  const date = input instanceof Date ? input : new Date(input);
  if (isUtcTimeZone(timeZone)) {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      millisecond: date.getUTCMilliseconds(),
      weekday: date.getUTCDay(),
    };
  }

  const parts = getPartsFormatter(timeZone).formatToParts(date);
  let year = 0;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let weekday = 0;

  for (const part of parts) {
    switch (part.type) {
      case 'year': year = Number(part.value); break;
      case 'month': month = Number(part.value); break;
      case 'day': day = Number(part.value); break;
      case 'hour': hour = Number(part.value) % 24; break;
      case 'minute': minute = Number(part.value); break;
      case 'second': second = Number(part.value); break;
      case 'weekday': weekday = WEEKDAY_INDEX[part.value] ?? 0; break;
      default: break;
    }
  }

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    millisecond: date.getUTCMilliseconds(),
    weekday,
  };
}

/**
 * Returns the timezone offset in minutes east of UTC (matching moment.utcOffset():
 * positive east of UTC like +480 for Asia/Shanghai, negative west like -300 for EST).
 */
export function getTimeZoneOffsetMinutes(input: DateInput, timeZone: string): number {
  if (isUtcTimeZone(timeZone)) return 0;
  const date = input instanceof Date ? input : new Date(input);
  const parts = getZonedParts(date, timeZone);
  const asUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, date.getUTCMilliseconds());
  return Math.round((asUtcMs - date.getTime()) / MS_PER_MINUTE);
}

/**
 * Converts wall-clock components in `timeZone` into a UTC Date instant.
 * Performs two offset passes to stay accurate across DST transitions.
 */
export function zonedWallTimeToDate(
  parts: {
    year: number;
    month: number; // 1-12
    day: number; // 1-31
    hour?: number;
    minute?: number;
    second?: number;
    millisecond?: number;
  },
  timeZone = 'UTC',
): Date {
  const hour = parts.hour ?? 0;
  const minute = parts.minute ?? 0;
  const second = parts.second ?? 0;
  const millisecond = parts.millisecond ?? 0;
  const asUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, hour, minute, second, millisecond);

  if (isUtcTimeZone(timeZone)) {
    return new Date(asUtcMs);
  }

  const offset1 = getTimeZoneOffsetMinutes(asUtcMs, timeZone);
  const candidate1 = asUtcMs - (offset1 * MS_PER_MINUTE);
  const offset2 = getTimeZoneOffsetMinutes(candidate1, timeZone);
  if (offset2 === offset1) {
    return new Date(candidate1);
  }
  const candidate2 = asUtcMs - (offset2 * MS_PER_MINUTE);
  const offset3 = getTimeZoneOffsetMinutes(candidate2, timeZone);
  return new Date(offset3 === offset2 ? candidate2 : candidate1);
}

export function getTimeZoneName(input: DateInput, timeZone = 'UTC'): string {
  if (timeZone === 'GMT') return 'GMT';
  if (isUtcTimeZone(timeZone)) return 'UTC';
  const date = input instanceof Date ? input : new Date(input);
  const parts = getTzNameFormatter(timeZone).formatToParts(date);
  return parts.find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
}

export function formatOffsetString(offsetMinutes: number, withColon: boolean): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(Math.trunc(offsetMinutes));
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  return withColon ? `${sign}${pad2(hours)}:${pad2(minutes)}` : `${sign}${pad2(hours)}${pad2(minutes)}`;
}

const TOKEN_REGEX = /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|Do|DD|D|dddd|ddd|HH|H|hh|h|mm|m|ss|s|SSS|ZZ|Z|z|A|a|LLL|LT|L/g;

function formatWithTokens(parts: ZonedDateParts, format: string, timeZone: string, date: Date): string {
  return format.replace(TOKEN_REGEX, (token, escaped?: string) => {
    if (escaped !== undefined) return escaped;
    switch (token) {
      case 'LLL': {
        const h12 = parts.hour % 12 || 12;
        const ampm = parts.hour < 12 ? 'AM' : 'PM';
        return `${MONTHS_LONG[parts.month - 1]} ${parts.day}, ${parts.year} ${h12}:${pad2(parts.minute)} ${ampm}`;
      }
      case 'LT': {
        const h12 = parts.hour % 12 || 12;
        const ampm = parts.hour < 12 ? 'AM' : 'PM';
        return `${h12}:${pad2(parts.minute)} ${ampm}`;
      }
      case 'L':
        return `${pad2(parts.month)}/${pad2(parts.day)}/${pad4(parts.year)}`;
      case 'YYYY': return pad4(parts.year);
      case 'YY': return pad2(parts.year % 100);
      case 'MMMM': return MONTHS_LONG[parts.month - 1];
      case 'MMM': return MONTHS_SHORT[parts.month - 1];
      case 'MM': return pad2(parts.month);
      case 'M': return String(parts.month);
      case 'Do': return getOrdinalDay(parts.day);
      case 'DD': return pad2(parts.day);
      case 'D': return String(parts.day);
      case 'dddd': return WEEKDAYS_LONG[parts.weekday];
      case 'ddd': return WEEKDAYS_SHORT[parts.weekday];
      case 'HH': return pad2(parts.hour);
      case 'H': return String(parts.hour);
      case 'hh': return pad2(parts.hour % 12 || 12);
      case 'h': return String(parts.hour % 12 || 12);
      case 'mm': return pad2(parts.minute);
      case 'm': return String(parts.minute);
      case 'ss': return pad2(parts.second);
      case 's': return String(parts.second);
      case 'SSS': return pad3(parts.millisecond);
      case 'A': return parts.hour < 12 ? 'AM' : 'PM';
      case 'a': return parts.hour < 12 ? 'am' : 'pm';
      case 'ZZ': return formatOffsetString(getTimeZoneOffsetMinutes(date, timeZone), false);
      case 'Z': return formatOffsetString(getTimeZoneOffsetMinutes(date, timeZone), true);
      case 'z': return getTimeZoneName(date, timeZone);
      default: return token;
    }
  });
}

export function formatDate(input: DateInput, format?: string, timeZone = 'UTC'): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  if (!format) {
    if (isUtcTimeZone(timeZone)) {
      return `${date.toISOString().slice(0, 19)}Z`;
    }
    const parts = getZonedParts(date, timeZone);
    const offset = formatOffsetString(getTimeZoneOffsetMinutes(date, timeZone), true);
    return `${pad4(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)}T${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}${offset}`;
  }
  const parts = getZonedParts(date, timeZone);
  return formatWithTokens(parts, format, timeZone, date);
}

/**
 * Parses a YYYY-MM-DD (or YYYY-MM / ISO) string strictly in UTC.
 * Returns null if the format doesn't match or the calendar date doesn't exist.
 */
export function parseStrictDateString(value: string, acceptedFormats?: readonly string[]): Date | null {
  const trimmed = value.trim();
  const formats = acceptedFormats ?? ['YYYY-MM-DD'];

  for (const fmt of formats) {
    if (fmt === 'YYYY-MM-DD') {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
      if (m) {
        const year = Number(m[1]);
        const month = Number(m[2]);
        const day = Number(m[3]);
        const d = new Date(Date.UTC(year, month - 1, day));
        if (d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day) {
          return d;
        }
      }
    } else if (fmt === 'YYYY-M-D') {
      const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
      if (m) {
        const year = Number(m[1]);
        const month = Number(m[2]);
        const day = Number(m[3]);
        const d = new Date(Date.UTC(year, month - 1, day));
        if (d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day) {
          return d;
        }
      }
    } else if (fmt === 'YYYY-MM') {
      const m = /^(\d{4})-(\d{2})$/.exec(trimmed);
      if (m) {
        const year = Number(m[1]);
        const month = Number(m[2]);
        if (month >= 1 && month <= 12) {
          return new Date(Date.UTC(year, month - 1, 1));
        }
      }
    } else if (fmt === 'YYYY-MM-DDTHH:mm:ssZ') {
      const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(trimmed);
      if (m) {
        const d = new Date(trimmed);
        if (!Number.isNaN(d.getTime()) && d.toISOString().slice(0, 19) + 'Z' === trimmed) {
          return d;
        }
      }
    } else if (fmt === 'YYYY-MM-DDTHH:mm:ss.SSSZ') {
      const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.(\d{3})Z$/.exec(trimmed);
      if (m) {
        const d = new Date(trimmed);
        if (!Number.isNaN(d.getTime()) && d.toISOString() === trimmed) {
          return d;
        }
      }
    }
  }
  return null;
}

/**
 * Matches `moment.tz(value, timeZone)` for date-only strings (`YYYY-MM-DD`),
 * interpreting midnight in `timeZone`. For full timestamps or Date objects,
 * returns the same instant.
 */
export function parseDateInTimeZone(input: DateInput, timeZone = 'UTC'): Date {
  if (typeof input === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (dateOnly) {
      return zonedWallTimeToDate(
        { year: Number(dateOnly[1]), month: Number(dateOnly[2]), day: Number(dateOnly[3]) },
        timeZone,
      );
    }
  }
  return toDate(input);
}

export function isValidCalendarDay(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

export function parseMonthName(abbr: string): number | null {
  return MONTH_INDEX[abbr.toLowerCase()] ?? null;
}

export function calendarDayDiff(a: DateInput, b: DateInput, timeZone = 'UTC'): number {
  const pa = getZonedParts(a, timeZone);
  const pb = getZonedParts(b, timeZone);
  const dayA = Date.UTC(pa.year, pa.month - 1, pa.day);
  const dayB = Date.UTC(pb.year, pb.month - 1, pb.day);
  return Math.round((dayA - dayB) / MS_PER_DAY);
}

export function formatCalendarDate(
  input: DateInput,
  referenceNow: DateInput,
  timeZone = 'UTC',
  formats?: CalendarFormats,
): string {
  const date = toDate(input);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  const merged = { ...DEFAULT_CALENDAR_FORMATS, ...formats };
  const diffDays = calendarDayDiff(date, referenceNow, timeZone);

  let format: string;
  if (diffDays < -6) {
    format = merged.sameElse;
  } else if (diffDays < -1) {
    format = merged.lastWeek;
  } else if (diffDays < 0) {
    format = merged.lastDay;
  } else if (diffDays < 1) {
    format = merged.sameDay;
  } else if (diffDays < 2) {
    format = merged.nextDay;
  } else if (diffDays < 7) {
    format = merged.nextWeek;
  } else {
    format = merged.sameElse;
  }

  return formatDate(date, format, timeZone);
}

function normalizeUnit(unit: DateUnit): 'ms' | 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year' {
  switch (unit) {
    case 'millisecond': case 'milliseconds': case 'ms': return 'ms';
    case 'second': case 'seconds': case 's': return 'second';
    case 'minute': case 'minutes': case 'm': return 'minute';
    case 'hour': case 'hours': case 'h': return 'hour';
    case 'day': case 'days': case 'd': return 'day';
    case 'week': case 'weeks': case 'w': return 'week';
    case 'month': case 'months': case 'M': return 'month';
    case 'year': case 'years': case 'y': return 'year';
  }
}

export function startOf(input: DateInput, unit: PeriodUnit, timeZone = 'UTC'): Date {
  const date = toDate(input);
  const parts = getZonedParts(date, timeZone);
  switch (normalizeUnit(unit)) {
    case 'hour':
      return zonedWallTimeToDate(
        { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour },
        timeZone,
      );
    case 'day':
      return zonedWallTimeToDate(
        { year: parts.year, month: parts.month, day: parts.day },
        timeZone,
      );
    case 'week': {
      const startDay = new Date(Date.UTC(parts.year, parts.month - 1, parts.day - parts.weekday));
      return zonedWallTimeToDate(
        { year: startDay.getUTCFullYear(), month: startDay.getUTCMonth() + 1, day: startDay.getUTCDate() },
        timeZone,
      );
    }
    case 'month':
      return zonedWallTimeToDate({ year: parts.year, month: parts.month, day: 1 }, timeZone);
    case 'year':
      return zonedWallTimeToDate({ year: parts.year, month: 1, day: 1 }, timeZone);
    default:
      throw new Error(`Unsupported startOf unit: ${unit}`);
  }
}

export function endOf(input: DateInput, unit: PeriodUnit, timeZone = 'UTC'): Date {
  const start = startOf(input, unit, timeZone);
  const next = addTime(start, 1, unit, timeZone);
  return new Date(next.getTime() - 1);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addTime(input: DateInput, amount: number, unit: DateUnit, timeZone = 'UTC'): Date {
  const date = toDate(input);
  const normalized = normalizeUnit(unit);

  switch (normalized) {
    case 'ms':
      return new Date(date.getTime() + amount);
    case 'second':
      return new Date(date.getTime() + (amount * MS_PER_SECOND));
    case 'minute':
      return new Date(date.getTime() + (amount * MS_PER_MINUTE));
    case 'hour':
      return new Date(date.getTime() + (amount * MS_PER_HOUR));
    case 'day':
      if (!Number.isInteger(amount)) {
        return new Date(date.getTime() + (amount * MS_PER_DAY));
      }
      if (isUtcTimeZone(timeZone)) {
        return new Date(date.getTime() + (amount * MS_PER_DAY));
      }
      {
        const p = getZonedParts(date, timeZone);
        const shifted = new Date(Date.UTC(p.year, p.month - 1, p.day + amount));
        return zonedWallTimeToDate({
          year: shifted.getUTCFullYear(),
          month: shifted.getUTCMonth() + 1,
          day: shifted.getUTCDate(),
          hour: p.hour,
          minute: p.minute,
          second: p.second,
          millisecond: p.millisecond,
        }, timeZone);
      }
    case 'week':
      return addTime(date, amount * 7, 'day', timeZone);
    case 'month': {
      if (!Number.isInteger(amount)) {
        return new Date(date.getTime() + (amount * AVERAGE_DAYS_PER_MONTH * MS_PER_DAY));
      }
      const p = getZonedParts(date, timeZone);
      const totalMonths = (p.year * 12) + (p.month - 1) + amount;
      const targetYear = Math.floor(totalMonths / 12);
      const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;
      const targetDay = Math.min(p.day, daysInMonth(targetYear, targetMonth));
      return zonedWallTimeToDate({
        year: targetYear,
        month: targetMonth,
        day: targetDay,
        hour: p.hour,
        minute: p.minute,
        second: p.second,
        millisecond: p.millisecond,
      }, timeZone);
    }
    case 'year': {
      if (!Number.isInteger(amount)) {
        return new Date(date.getTime() + (amount * AVERAGE_DAYS_PER_YEAR * MS_PER_DAY));
      }
      const p = getZonedParts(date, timeZone);
      const targetYear = p.year + amount;
      const targetDay = Math.min(p.day, daysInMonth(targetYear, p.month));
      return zonedWallTimeToDate({
        year: targetYear,
        month: p.month,
        day: targetDay,
        hour: p.hour,
        minute: p.minute,
        second: p.second,
        millisecond: p.millisecond,
      }, timeZone);
    }
  }
}

export function subtractTime(input: DateInput, amount: number, unit: DateUnit, timeZone = 'UTC'): Date {
  return addTime(input, -amount, unit, timeZone);
}

export function isSamePeriod(a: DateInput, b: DateInput, unit: 'day' | 'month' | 'year', timeZone = 'UTC'): boolean {
  const pa = getZonedParts(a, timeZone);
  const pb = getZonedParts(b, timeZone);
  if (unit === 'year') return pa.year === pb.year;
  if (unit === 'month') return pa.year === pb.year && pa.month === pb.month;
  return pa.year === pb.year && pa.month === pb.month && pa.day === pb.day;
}

export function isBeforePeriod(a: DateInput, b: DateInput, unit?: 'day' | 'month' | 'year', timeZone = 'UTC'): boolean {
  if (!unit) return toDate(a).getTime() < toDate(b).getTime();
  return startOf(a, unit, timeZone).getTime() < startOf(b, unit, timeZone).getTime();
}

export function isAfterPeriod(a: DateInput, b: DateInput, unit?: 'day' | 'month' | 'year' | 'hours', timeZone = 'UTC'): boolean {
  if (!unit) return toDate(a).getTime() > toDate(b).getTime();
  return startOf(a, unit, timeZone).getTime() > startOf(b, unit, timeZone).getTime();
}

export function isSameOrAfter(a: DateInput, b: DateInput): boolean {
  return toDate(a).getTime() >= toDate(b).getTime();
}

function monthDiff(a: Date, b: Date): number {
  const wholeMonthDiff = ((b.getUTCFullYear() - a.getUTCFullYear()) * 12) + (b.getUTCMonth() - a.getUTCMonth());
  const anchor = addTime(a, wholeMonthDiff, 'month', 'UTC');
  let adjust: number;
  if (b.getTime() - anchor.getTime() < 0) {
    const anchor2 = addTime(a, wholeMonthDiff - 1, 'month', 'UTC');
    adjust = (b.getTime() - anchor.getTime()) / (anchor.getTime() - anchor2.getTime());
  } else {
    const anchor2 = addTime(a, wholeMonthDiff + 1, 'month', 'UTC');
    adjust = (b.getTime() - anchor.getTime()) / (anchor2.getTime() - anchor.getTime());
  }
  return -(wholeMonthDiff + adjust);
}

export function diffInUnit(
  a: DateInput,
  b: DateInput,
  unit: DateUnit = 'ms',
  floating = false,
): number {
  const da = toDate(a);
  const db = toDate(b);
  const diffMs = da.getTime() - db.getTime();
  let result: number;
  switch (normalizeUnit(unit)) {
    case 'ms': result = diffMs; break;
    case 'second': result = diffMs / MS_PER_SECOND; break;
    case 'minute': result = diffMs / MS_PER_MINUTE; break;
    case 'hour': result = diffMs / MS_PER_HOUR; break;
    case 'day': result = diffMs / MS_PER_DAY; break;
    case 'week': result = diffMs / MS_PER_WEEK; break;
    case 'month': result = monthDiff(da, db); break;
    case 'year': result = monthDiff(da, db) / 12; break;
  }
  return floating ? result : (result < 0 ? Math.ceil(result) : Math.floor(result));
}

export function durationToMs(amount: number, unit: DateUnit): number {
  switch (normalizeUnit(unit)) {
    case 'ms': return amount;
    case 'second': return amount * MS_PER_SECOND;
    case 'minute': return amount * MS_PER_MINUTE;
    case 'hour': return amount * MS_PER_HOUR;
    case 'day': return amount * MS_PER_DAY;
    case 'week': return amount * MS_PER_WEEK;
    case 'month': return amount * 30 * MS_PER_DAY;
    case 'year': return amount * 365 * MS_PER_DAY;
  }
}

export function durationToHours(amount: number, unit: DateUnit): number {
  return durationToMs(amount, unit) / MS_PER_HOUR;
}

export function durationToDays(amount: number, unit: DateUnit): number {
  return durationToMs(amount, unit) / MS_PER_DAY;
}

export function minDate(dates: readonly Date[]): Date {
  let min = dates[0];
  for (let i = 1; i < dates.length; i++) {
    if (dates[i].getTime() < min.getTime()) {
      min = dates[i];
    }
  }
  return min;
}

/**
 * Matches `moment.relativeTimeThreshold('ss', 0); moment(target).fromNow(true)`
 * with the forum's compact relativeTime locale (`42s`, `5m`, `1h`, `2d`, `1mo`, `2y`).
 */
export function formatRelativeDuration(target: DateInput, now: DateInput = new Date()): string {
  const secondsApart = Math.abs(toDate(now).getTime() - toDate(target).getTime()) / 1000;
  if (secondsApart < 45) {
    return `${Math.round(secondsApart)}s`;
  } else if (secondsApart < 45 * 60) {
    return `${Math.round(secondsApart / 60)}m`;
  } else if (secondsApart < 22 * 60 * 60) {
    return `${Math.round(secondsApart / 3600)}h`;
  } else if (secondsApart < 26 * 24 * 60 * 60) {
    return `${Math.round(secondsApart / 86400)}d`;
  } else if (secondsApart < 320 * 24 * 60 * 60) {
    return `${Math.round(secondsApart / (30.4 * 86400))}mo`;
  } else {
    return `${Math.round(secondsApart / (365 * 86400))}y`;
  }
}

export function toUtcIsoDateTimeString(input: DateInput): string {
  return formatDate(input, 'YYYY-MM-DD HH:mm:ss', 'UTC');
}
