import type { NextRequest } from 'next/server';
import { checkCronRequestAuthorization } from '@/server/utils/cronAuth';
import { updateReviewVoteTotals } from '@/server/reviewVoteUpdate';
import { 
  REVIEW_YEAR, 
  getNominationPhaseEnd, 
  getReviewPhaseEnd
} from '@/lib/reviewUtils';
import { isSamePeriod, startOf, subtractTime } from '@/lib/utils/dates';

/**
 * Checks if today is one of the target dates for updating review vote totals:
 * - 24 hours before the review phase starts (end of nominations)
 * - 24 hours before the voting phase starts (end of reviews)
 * - Halfway between those two dates
 * 
 * Returns the vote phase to update, or null if today is not a target date.
 */
function getVotePhaseToUpdate(): 'nominationVote' | 'finalVote' | null {
  const today = startOf(new Date(), 'day', 'UTC');
  
  const nominationsEnd = getNominationPhaseEnd(REVIEW_YEAR);
  const reviewsEnd = getReviewPhaseEnd(REVIEW_YEAR);
  
  const beforeReviewPhase = startOf(subtractTime(nominationsEnd, 24, 'hours', 'UTC'), 'day', 'UTC');
  const beforeVotingPhase = startOf(subtractTime(reviewsEnd, 24, 'hours', 'UTC'), 'day', 'UTC');
  const midpoint = startOf(
    new Date(nominationsEnd.getTime() + ((reviewsEnd.getTime() - nominationsEnd.getTime()) / 2)),
    'day',
    'UTC',
  );
  
  if (isSamePeriod(today, beforeReviewPhase, 'day', 'UTC') || isSamePeriod(today, midpoint, 'day', 'UTC')) {
    return 'nominationVote';
  }
  
  if (isSamePeriod(today, beforeVotingPhase, 'day', 'UTC')) {
    return 'finalVote';
  }
  
  return null;
}

export async function GET(request: NextRequest) {
  const authError = checkCronRequestAuthorization(request);
  if (authError) {
    return authError;
  }

  const votePhase = getVotePhaseToUpdate();
  
  if (votePhase) {
    // eslint-disable-next-line no-console
    console.log(`Running updateReviewVoteTotals for ${votePhase}`);
    await updateReviewVoteTotals(votePhase);
    // eslint-disable-next-line no-console
    console.log(`Completed updateReviewVoteTotals for ${votePhase}`);
    return new Response(`Updated ${votePhase}`, { status: 200 });
  }

  // eslint-disable-next-line no-console
  console.log('updateReviewVoteTotals cron: not a target date, skipping');
  return new Response('Not a target date, skipping', { status: 200 });
}

