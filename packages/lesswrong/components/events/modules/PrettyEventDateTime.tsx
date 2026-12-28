import React from 'react';
import { addTime, formatDate, isBeforePeriod, isSamePeriod, toDate } from '@/lib/utils/dates';
import TimeTag from "../../common/TimeTag";


/**
 * Returns the event datetimes in a user-friendly format,
 * ex: Mon, Jan 3 at 4:30 - 5:30 PM
 * 
 * @param post - The event to be checked.
 * @param timezone - (Optional) Convert datetimes to this timezone.
 * @param dense - (Optional) Exclude the day of the week.
 * @returns The formatted event datetimes.
 */
export const PrettyEventDateTime = ({
  now,
  post,
  timezone,
  dense = false,
}: {
  now: Date,
  post: Pick<DbPost | PostsBase, 'startTime' | 'endTime' | 'localStartTime' | 'localEndTime'>,
  timezone?: string;
  dense?: boolean;
}) => {
  if (!post.startTime) return <>TBD</>;
  let start = toDate(post.startTime);
  let end = post.endTime ? toDate(post.endTime) : null;
  // if we have event times in the local timezone, use those instead
  const useLocalTimes = post.localStartTime && (!post.endTime || post.localEndTime);

  // prefer to use the provided timezone
  let displayTimezone = 'UTC';
  let tz = ` ${formatDate(start, "[UTC]ZZ", 'UTC')}`;
  if (timezone) {
    displayTimezone = timezone;
    tz = ` ${formatDate(start, "z", timezone)}`;
  } else if (useLocalTimes) {
    // see postResolvers.ts for more on how local times work
    start = toDate(post.localStartTime!);
    end = post.localEndTime ? toDate(post.localEndTime) : null;
    tz = "";
  }

  // hide the year if it's reasonable to assume it
  const sixMonthsFromNow = addTime(now, 6, "months", displayTimezone);
  const startYear = isSamePeriod(now, start, "year", displayTimezone) || isBeforePeriod(start, sixMonthsFromNow) ? "" : `, ${formatDate(start, "YYYY", displayTimezone)}`;

  const startDate = dense ? formatDate(start, "MMM D", displayTimezone) : formatDate(start, "ddd, MMM D", displayTimezone);
  const startTime = formatDate(start, "h:mm", displayTimezone).replace(":00", "");
  let startAmPm = ` ${formatDate(start, "A", displayTimezone)}`;

  if (!end) {
    // just a start time
    // ex: Starts on Mon, Jan 3 at 4:30 PM
    // ex: Starts on Mon, Jan 3, 2023 at 4:30 PM EST
    return (
      <TimeTag dateTime={post.startTime}>{`${
        dense ? "" : "Starts on "
      }${startDate}${startYear} at ${startTime}${startAmPm}${tz}`}</TimeTag>
    );
  }

  const endTime = formatDate(end, "h:mm A", displayTimezone).replace(":00", "");
  // start and end time on the same day
  // ex: Mon, Jan 3 at 4:30 - 5:30 PM
  // ex: Mon, Jan 3, 2023 at 4:30 - 5:30 PM EST
  if (isSamePeriod(start, end, "day", displayTimezone)) {
    // hide the start time am/pm if it's the same as the end time's
    startAmPm = formatDate(start, "A", displayTimezone) === formatDate(end, "A", displayTimezone) ? "" : startAmPm;
    return (
      <TimeTag dateTime={post.startTime}>
        {`${startDate}${startYear} at ${startTime}${startAmPm} – ${endTime}${tz}`}
      </TimeTag>
    );
  }

  // start and end time on different days
  // ex: Mon, Jan 3 at 4:30 PM - Tues, Jan 4 at 5:30 PM
  // ex: Mon, Jan 3, 2023 at 4:30 PM - Tues, Jan 4, 2023 at 5:30 PM EST
  const endDate = dense ? formatDate(end, "MMM D", displayTimezone) : formatDate(end, "ddd, MMM D", displayTimezone);
  const endYear = isSamePeriod(now, end, "year", displayTimezone) || isBeforePeriod(end, sixMonthsFromNow) ? "" : `, ${formatDate(end, "YYYY", displayTimezone)}`;
  return (
    <>
      <TimeTag dateTime={post.startTime}>{`${startDate}${startYear} at ${startTime}${startAmPm}`}</TimeTag>
      {" – "}
      <TimeTag dateTime={post.endTime ?? end.toISOString()}>{`${endDate}${endYear} at ${endTime}${tz}`}</TimeTag>
    </>
  );
};

export default PrettyEventDateTime;


