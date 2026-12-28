import React from 'react';
import { formatDate } from '@/lib/utils/dates';
import { useTimezone } from '../common/withTimezone';
import { formatRelative } from '../../lib/utils/timeFormat';
import LWTooltip from "./LWTooltip";
import TimeTag from "./TimeTag";
import { useCurrentTime } from '@/lib/utils/TimeProvider';

export const ExpandedDate = ({date}: {date: Date | string}) => {
  return <FormatDate date={date} format={"LLL z"} />
};

/**
 * A relative time/date, like "4d". If tooltip is true (default), hover over
 * for the actual (non-relative) date/time.
 */
const FormatDate = ({date, format, includeAgo, tooltip=true, granularity="datetime", className}: {
  date: Date | string,
  format?: string,
  includeAgo?: boolean,
  tooltip?: React.ReactNode | boolean,
  /**
   * For the machine-readable (but not visible) datetime attribute that is set
   * on the <time> tag, whether to render as a full datetime or just a date
   * */
  granularity?: "date" | "datetime",
  className?: string
}) => {
  const now = useCurrentTime();
  const { timezone } = useTimezone();
  const dateToRender = date||now;
  const dateTimeAttr = granularity === "datetime" ? dateToRender : formatDate(dateToRender, "YYYY-MM-DD", timezone)
  let displayFormat = format;

  const formatted = (
    <TimeTag dateTime={dateTimeAttr} className={className}>
      {displayFormat ? formatDate(dateToRender, displayFormat, timezone) : formatRelative(dateToRender, now, includeAgo)}
    </TimeTag>
  );

  if (tooltip) {
    return <LWTooltip title={
      (typeof tooltip === 'boolean'
        ? <ExpandedDate date={date}/>
        : tooltip)
    }>
      {formatted}
    </LWTooltip>
  } else {
    return formatted;
  }
};

export default FormatDate;


