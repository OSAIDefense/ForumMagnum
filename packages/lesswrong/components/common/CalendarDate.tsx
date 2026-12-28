import React from 'react';
import { formatCalendarDate } from '@/lib/utils/dates';
import { useCurrentTime } from '@/lib/utils/TimeProvider';
import { useTimezone } from '../common/withTimezone';
import TimeTag from "./TimeTag";

/**
 * A date rendered in calendar format. Includes special cases like
 * "Yesterday at 1:00 PM", "Last Tuesday at 1:00 PM". Turns into a
 * more normal date (in locale format) if more than a week away.
 */
const CalendarDate = ({date}: {
  date: Date | string,
}) => {
  const { timezone } = useTimezone();
  const now = useCurrentTime();
  return <TimeTag dateTime={date}>{formatCalendarDate(date, now, timezone)}</TimeTag>
};

export default CalendarDate;


