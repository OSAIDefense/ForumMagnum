import React from 'react';
import groupBy from 'lodash/groupBy';
import uniq from 'lodash/uniq'
import { formatDate, toDate } from '@/lib/utils/dates';
import { useTimezone } from '../common/withTimezone';
import DebateResponseBlock, { DebateResponseWithReplies } from './DebateResponseBlock';
import DeferRender from '../common/DeferRender';
import { filterNonnull } from '@/lib/utils/typeGuardUtils';
import { defineStyles, useStyles } from '../hooks/useStyles';

const styles = defineStyles("DebateBody", (theme: ThemeType) => ({
  root: {
  },
}));

export const DebateBody = ({ debateResponses, post }: {
  debateResponses: DebateResponseWithReplies[],
  post: PostsWithNavigation | PostsWithNavigationAndRevision,
}) => {
  const classes = useStyles(styles);
  const { timezone } = useTimezone();
  const orderedParticipantList = filterNonnull(uniq(debateResponses.map(({ comment }) => comment.userId)));

  return (<DeferRender ssr={false}>
    <div className={classes.root}>
      {
        // First group all responses by day, for the client's timezone (which is why this is in a NoSSR block)
        Object.entries(groupBy(debateResponses, ({ comment }) => formatDate(comment.postedAt, 'MMM DD, YYYY', timezone)))
        // Then sort them by day, ascending, since we're reading the debate in order
        .sort(([firstDate], [secondDate]) => toDate(firstDate).getTime() - toDate(secondDate).getTime())
        // Now, we're going to create blocks of sequential-responses-by-author
        .flatMap(([daySeparator, perDayDebateResponses], dayIdx) => {
          const debateResponseBlocks: DebateResponseWithReplies[][] = [];
          let lastAuthorId: string | null;

          perDayDebateResponses.sort((c1, c2) => toDate(c1.comment.postedAt).getTime() - toDate(c2.comment.postedAt).getTime()).forEach((debateResponse) => {
            const currentAuthorId = debateResponse.comment.userId;
            if (currentAuthorId === lastAuthorId) {
              const authorBlock = debateResponseBlocks.pop() ?? [];
              authorBlock.push(debateResponse);
              debateResponseBlocks.push(authorBlock);
            } else {
              lastAuthorId = currentAuthorId;
              const authorBlock = [debateResponse];
              debateResponseBlocks.push(authorBlock);
            }
          });

          return debateResponseBlocks.map((debateResponseBlock, blockIdx) => {
            // We only want to show the day separator above the first response in the block
            const showDaySeparator = blockIdx === 0;
            const daySeparatorAttribute = showDaySeparator ? { daySeparator } : {};
            return <DebateResponseBlock
              key={`debate-comment-block-${dayIdx}-${blockIdx}`}
              responses={debateResponseBlock}
              post={post}
              orderedParticipantList={orderedParticipantList}
              { ...daySeparatorAttribute }
            />;
          });
        })
      }
    </div>
  </DeferRender>);
}

export default DebateBody;


