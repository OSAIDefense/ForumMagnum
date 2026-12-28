import React, { useState } from 'react';
import { useCurrentTime } from '../../lib/utils/timeUtil';
import { addTime, endOf, formatDate, startOf } from '@/lib/utils/dates';
import { useTimezone } from '../common/withTimezone';
import { getTimeBlockTitle } from './PostsTimeframeList';
import { loadMoreTimeframeMessages, TimeframeType } from './timeframeUtils';
import PostsTimeBlock from "./PostsTimeBlock";
import { Typography } from "../common/Typography";

interface TimeBlockRange {
  before: Date
  after: Date
  // Approximate size of the timeframe (used for things like the empty-list message)
  timeframe: TimeframeType
  // Title on the block, with variants for different screen sizes
  getTitle: (size: 'xsDown' | 'smUp' | null) => string
}

const PostsTimeframeListExponential = ({postListParameters}: {
  postListParameters: PostsViewTerms,
}) => {
  const now = useCurrentTime();
  const { timezone } = useTimezone();
  const [moreMonthsCount,setMoreMonthsCount] = useState(0);
  
  const loadMoreMonths = () => {
    setMoreMonthsCount(moreMonthsCount + 12);
  }

  const timeframes: TimeBlockRange[] = [
    // Today and Yesterday
    {
      after: startOf(addTime(now, -24, 'hours', timezone), 'day', timezone),
      before: endOf(now, 'day', timezone),
      timeframe: "daily",
      getTitle: (_size) => "Today and Yesterday",
    },
    // Past week
    {
      after: startOf(addTime(now, -7*24, 'hours', timezone), 'day', timezone),
      before: startOf(addTime(now, -24, 'hours', timezone), 'day', timezone),
      timeframe: "weekly",
      getTitle: (_size) => "Past week",
    },
    // Past two weeks
    {
      after: startOf(addTime(now, -14*24, 'hours', timezone), 'day', timezone),
      before: startOf(addTime(now, -7*24, 'hours', timezone), 'day', timezone),
      timeframe: "weekly",
      getTitle: (_size) => "Past 14 days",
    },
    // Past month
    {
      after: startOf(addTime(now, -31*24, 'hours', timezone), 'day', timezone),
      before: startOf(addTime(now, -14*24, 'hours', timezone), 'day', timezone),
      timeframe: "monthly",
      getTitle: (_size) => "Past 31 days",
    }
  ];
  
  // Past two months, round to earlier month boundary
  const roundedMonthStart = addTime(startOf(addTime(now, -31*24, 'hours', timezone), 'month', timezone), -1, 'M', timezone);
  timeframes.push({
    after: roundedMonthStart,
    before: startOf(addTime(now, -31*24, 'hours', timezone), 'day', timezone),
    timeframe: "monthly",
    getTitle: (_size) => `Since ${formatDate(roundedMonthStart, "MMMM Do", timezone)}`,
  });

  // Month-blocks created by clicking Load More
  for (let i=0; i<moreMonthsCount; i++) {
    const monthStart = addTime(roundedMonthStart, -(i+1), 'M', timezone);
    const monthEnd = addTime(roundedMonthStart, -i, 'M', timezone);
    timeframes.push({
      after: monthStart,
      before: monthEnd,
      timeframe: "monthly",
      getTitle: (size) => getTimeBlockTitle(monthStart, 'monthly', size, timezone),
    });
  }

  return <div>
    {timeframes.map((timeframe,i) => <div key={i}>
      <PostsTimeBlock
        dateForTitle={timeframe.after}
        getTitle={timeframe.getTitle}
        before={timeframe.before}
        after={timeframe.after}
        timeframe={timeframe.timeframe}
        terms={{
          ...postListParameters,
          limit: 16
        }}
        timeBlockLoadComplete={()=>{}}
        hideIfEmpty={true}
        isMostRecent={i === 0}
        shortform="frontpage"
        includeTags={true}
      />
    </div>)}
    <Typography
      variant="body1"
      onClick={loadMoreMonths}
    >
      <a>{loadMoreTimeframeMessages["monthly"]}</a>
    </Typography>
  </div>
}

export default PostsTimeframeListExponential;
