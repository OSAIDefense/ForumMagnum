/**
 * Moderator notes (`user.sunshineNotes`) are a single freeform text field which
 * we and moderators have, by convention, written newest-entry-first, with each
 * entry starting with a signature line like `Aug 15, 3:42 PM, Raemon: `
 * (see `getSignatureWithNote`). This parses that text back into entries, so the
 * supermod UI can display the signature separately from the note body.
 *
 * Text before the first recognized signature (or notes written in some older
 * format) becomes a single entry with no timestamp/author.
 */

import { getZonedParts, isValidCalendarDay, parseMonthName, zonedWallTimeToDate } from '@/lib/utils/dates';

export interface ModeratorNoteEntry {
  /** eg "Aug 15, 3:42 PM"; null for text that had no recognizable signature */
  timestamp: string | null;
  /** `timestamp` resolved to a Date, or null if it wasn't in a format we recognize */
  date: Date | null;
  author: string | null;
  body: string;
}

interface ModeratorNoteEntryDraft {
  timestamp: string | null;
  author: string | null;
  bodyLines: string[];
}

// "Aug 15" or "15 Aug" (optionally with a year) or "8/15/2025", optionally followed
// by a time. Old notes were written by hand or by earlier signature formats, so
// this is deliberately looser than what `getSignature` currently produces.
const DATE_PATTERN = String.raw`(?:[A-Z][a-z]{2}\s+\d{1,2}(?:,\s*\d{4})?|\d{1,2}\s+[A-Z][a-z]{2}(?:,?\s*\d{4})?|\d{1,2}\/\d{1,2}\/\d{2,4})(?:,?\s*\d{1,2}:\d{2}(?::\d{2})?\s*(?:[AP]M)?)?`;
const SIGNATURE_LINE = new RegExp(String.raw`^(${DATE_PATTERN}),\s*([^:\n]{1,60}?)\s*:[ \t]*(.*)$`);

// `getSignature` writes timestamps in Pacific time, and most legacy notes were
// also written by moderators in that timezone, so that's our best guess for how
// to interpret a signature that carries no timezone of its own.
const SIGNATURE_TIMEZONE = 'America/Los_Angeles';

// Commas are stripped before parsing, so the patterns only need to cover which
// date and time formats we accept, not how they were punctuated.
const TIME_SUFFIX = String.raw`(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([AP]M))?)?$`;
const MMM_D_PATTERN = new RegExp(String.raw`^([A-Z][a-z]{2})\s+(\d{1,2})(?:\s+(\d{4}))?${TIME_SUFFIX}`);
const D_MMM_PATTERN = new RegExp(String.raw`^(\d{1,2})\s+([A-Z][a-z]{2})(?:\s+(\d{4}))?${TIME_SUFFIX}`);
const SLASH_DATE_PATTERN = new RegExp(String.raw`^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})${TIME_SUFFIX}`);

function parseTimeParts(
  hourStr: string | undefined,
  minuteStr: string | undefined,
  secondStr: string | undefined,
  ampm: string | undefined,
): { hour: number; minute: number; second: number } | null {
  if (!hourStr || !minuteStr) {
    return { hour: 0, minute: 0, second: 0 };
  }
  let hour = Number(hourStr);
  const minute = Number(minuteStr);
  const second = secondStr ? Number(secondStr) : 0;
  if (minute < 0 || minute > 59 || second < 0 || second > 59) return null;
  if (ampm) {
    if (hour < 1 || hour > 12) return null;
    if (ampm === 'AM') {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }
  } else if (hour < 0 || hour > 23) {
    return null;
  }
  return { hour, minute, second };
}

function parseNormalizedSignature(normalized: string): {
  year: number | null;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} | null {
  const mmmD = MMM_D_PATTERN.exec(normalized);
  if (mmmD) {
    const month = parseMonthName(mmmD[1]);
    const day = Number(mmmD[2]);
    const year = mmmD[3] ? Number(mmmD[3]) : null;
    const time = parseTimeParts(mmmD[4], mmmD[5], mmmD[6], mmmD[7]);
    if (!month || !time) return null;
    return { year, month, day, ...time };
  }

  const dMmm = D_MMM_PATTERN.exec(normalized);
  if (dMmm) {
    const day = Number(dMmm[1]);
    const month = parseMonthName(dMmm[2]);
    const year = dMmm[3] ? Number(dMmm[3]) : null;
    const time = parseTimeParts(dMmm[4], dMmm[5], dMmm[6], dMmm[7]);
    if (!month || !time) return null;
    return { year, month, day, ...time };
  }

  const slash = SLASH_DATE_PATTERN.exec(normalized);
  if (slash) {
    const month = Number(slash[1]);
    const day = Number(slash[2]);
    const rawYear = Number(slash[3]);
    const year = slash[3].length === 2 ? (rawYear <= 68 ? 2000 + rawYear : 1900 + rawYear) : rawYear;
    const time = parseTimeParts(slash[4], slash[5], slash[6], slash[7]);
    if (!time) return null;
    return { year, month, day, ...time };
  }

  return null;
}

function finishDraft(draft: ModeratorNoteEntryDraft | null): Omit<ModeratorNoteEntry, 'date'> | null {
  if (!draft) return null;
  const bodyLines = [...draft.bodyLines];
  while (bodyLines.length && !bodyLines[bodyLines.length - 1].trim()) bodyLines.pop();
  while (bodyLines.length && !bodyLines[0].trim()) bodyLines.shift();
  const body = bodyLines.join('\n');
  if (!body && !draft.author) return null;
  return { timestamp: draft.timestamp, author: draft.author, body };
}

/**
 * Resolve a signature timestamp against an upper bound: notes are written
 * newest-first, so an entry can't be newer than the entry above it (or, for the
 * first entry, than now). Most signatures omit the year, in which case we pick
 * the most recent year that keeps the entry at or below that bound, so that
 * years-old notes don't render as if they were written this year.
 */
function resolveTimestamp(timestamp: string | null, noLaterThan: Date): Date | null {
  if (!timestamp) return null;
  const normalized = timestamp.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const parsed = parseNormalizedSignature(normalized);
  if (!parsed) return null;

  if (parsed.year !== null) {
    if (!isValidCalendarDay(parsed.year, parsed.month, parsed.day)) return null;
    return zonedWallTimeToDate(
      { year: parsed.year, month: parsed.month, day: parsed.day, hour: parsed.hour, minute: parsed.minute, second: parsed.second },
      SIGNATURE_TIMEZONE,
    );
  }

  let candidateYear = getZonedParts(noLaterThan, SIGNATURE_TIMEZONE).year;
  if (!isValidCalendarDay(candidateYear, parsed.month, parsed.day)) return null;
  let candidate = zonedWallTimeToDate(
    { year: candidateYear, month: parsed.month, day: parsed.day, hour: parsed.hour, minute: parsed.minute, second: parsed.second },
    SIGNATURE_TIMEZONE,
  );
  if (candidate.getTime() > noLaterThan.getTime()) {
    candidateYear -= 1;
    if (!isValidCalendarDay(candidateYear, parsed.month, parsed.day)) return null;
    candidate = zonedWallTimeToDate(
      { year: candidateYear, month: parsed.month, day: parsed.day, hour: parsed.hour, minute: parsed.minute, second: parsed.second },
      SIGNATURE_TIMEZONE,
    );
  }
  return candidate;
}

export function parseModeratorNotes(notes: string | null | undefined, now: Date): ModeratorNoteEntry[] {
  const parsedEntries: Array<Omit<ModeratorNoteEntry, 'date'>> = [];
  let draft: ModeratorNoteEntryDraft | null = null;

  for (const line of (notes ?? '').split('\n')) {
    const signature = SIGNATURE_LINE.exec(line);
    if (signature) {
      const finished = finishDraft(draft);
      if (finished) parsedEntries.push(finished);
      draft = { timestamp: signature[1], author: signature[2], bodyLines: [signature[3]] };
    } else {
      draft ??= { timestamp: null, author: null, bodyLines: [] };
      draft.bodyLines.push(line);
    }
  }

  const lastEntry = finishDraft(draft);
  if (lastEntry) parsedEntries.push(lastEntry);

  // A day of slack, since a signature is written in Pacific time but might be
  // read from a clock that's slightly behind, or in an earlier timezone.
  let noLaterThan = new Date(now.getTime() + (24 * 60 * 60 * 1000));
  return parsedEntries.map(entry => {
    const date = resolveTimestamp(entry.timestamp, noLaterThan);
    if (date) noLaterThan = date;
    return { ...entry, date };
  });
}
