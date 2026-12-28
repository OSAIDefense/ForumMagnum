import { addTime, getZonedParts, minDate, subtractTime, zonedWallTimeToDate } from '@/lib/utils/dates';

const DAY_OF_WEEK_INDEX: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

function parseDayOfWeekIndex(dayName: string): number {
  const index = DAY_OF_WEEK_INDEX[dayName.toLowerCase()];
  if (index === undefined) {
    throw new Error(`Invalid day of week: ${dayName}`);
  }
  return index;
}
import { compile as compileHtmlToText } from 'html-to-text'
import sumBy from 'lodash/sumBy';
import type { KarmaChangesArgs } from './collections/users/karmaChangesGraphQL';
import { karmaChangeNotifierDefaultSettings, KarmaChangeSettingsType } from '@/lib/collections/users/helpers';

// Our graphql type codegen returns output types with Dates as strings because
// that's what we get on the client, but isn't what we return from the resolver(s).
type KarmaChangesResult = Omit<KarmaChanges, 'startDate' | 'endDate' | 'nextBatchDate'> & {
  startDate: Date;
  endDate: Date;
  nextBatchDate: Date | null;
}

// Use html-to-text's compile() wrapper (baking in the default options) to make it faster when called repeatedly
const htmlToTextDefault = compileHtmlToText();

const COMMENT_DESCRIPTION_LENGTH = 500;

// Given a user and a date range, get a summary of karma changes that occurred
// during that date range.
//
// For example:
// {
//   totalChange: 10,
//   startDate: Date("2018-09-09"),
//   endDate: Date("2018-09-10"),
//   documents: [
//     {
//       _id: "12345",
//       collectionName: "Posts",
//       scoreChange: 3,
//     },
//     {
//       _id: "12345",
//       collectionName: "Comments",
//       scoreChange: -1,
//     },
//   ]
// }
export const getKarmaChanges = async ({user, startDate, endDate, nextBatchDate=null, af=false, context}: {
  user: DbUser,
  startDate: Date,
  endDate: Date,
  nextBatchDate?: Date|null,
  af?: boolean,
  context: ResolverContext,
}): Promise<KarmaChangesResult> => {
  if (!user) throw new Error("Missing required argument: user");
  if (!startDate) throw new Error("Missing required argument: startDate");
  if (!endDate) throw new Error("Missing required argument: endDate");
  if (startDate > endDate)
    throw new Error("getKarmaChanges: endDate must be after startDate");

  const {showNegativeKarma, updateFrequency} = user.karmaChangeNotifierSettings ??
    karmaChangeNotifierDefaultSettings.get(context);

  const votesRepo = context.repos.votes;
  const queryArgs: KarmaChangesArgs = {
    userId: user._id,
    startDate,
    endDate,
    af,
    showNegative: showNegativeKarma,
  };

  const { changedComments, changedPosts, changedTagRevisions } = await votesRepo.getLWKarmaChanges(queryArgs);

  // Replace comment bodies with abbreviated plain-text versions (rather than
  // HTML).
  for (let comment of changedComments) {
    comment.description = htmlToTextDefault(comment.description ?? "")
      .substring(0, COMMENT_DESCRIPTION_LENGTH);
  }

  // Fill in tag references
  const tagIdsReferenced = new Set<string>();
  for (let changedComment of changedComments) {
    if (changedComment.tagId)
      tagIdsReferenced.add(changedComment.tagId);
  }
  for (let changedTagRevision of changedTagRevisions) {
    if (changedTagRevision.tagId)
      tagIdsReferenced.add(changedTagRevision.tagId);
  }
  
  const tagIdToMetadata = await mapTagIdsToMetadata([...tagIdsReferenced.keys()], context)
  for (let changedComment of changedComments) {
    if (changedComment.tagId) {
      changedComment.tagSlug = tagIdToMetadata[changedComment.tagId]?.slug ?? null;
    }
  }
  for (let changedRevision of changedTagRevisions) {
    if (changedRevision.tagId) {
      changedRevision.tagSlug = tagIdToMetadata[changedRevision.tagId]?.slug ?? null;
      changedRevision.tagName = tagIdToMetadata[changedRevision.tagId]?.name ?? null;
    }
  }
  
  
  let totalChange =
      sumBy(changedPosts, (doc: any)=>doc.scoreChange)
    + sumBy(changedComments, (doc: any)=>doc.scoreChange)
    + sumBy(changedTagRevisions, (doc: any)=>doc.scoreChange);
  
  return {
    totalChange,
    startDate,
    endDate,
    nextBatchDate,
    updateFrequency,
    posts: changedPosts,
    comments: changedComments,
    tagRevisions: changedTagRevisions,
  };
}

const mapTagIdsToMetadata = async (tagIds: Array<string>, context: ResolverContext): Promise<Partial<Record<string,{slug: string, name: string}>>> => {
  const { Tags, loaders } = context;
  const mapping: Record<string,{slug: string, name: string}> = {};
  await Promise.all(tagIds.map(async (tagId: string) => {
    const tag = context
      ? await loaders.Tags.load(tagId)
      : await Tags.findOne(tagId)
    if (tag?.slug) {
      mapping[tagId] = {
        slug: tag.slug,
        name: tag.name
      };
    }
  }));
  return mapping;
}

export function getKarmaChangeDateRange({settings, now, lastOpened=null, lastBatchStart=null}: {
  settings: any,
  now: Date,
  lastOpened?: Date|null,
  lastBatchStart?: Date|null,
}): null|{start: any, end: any}
{
  // karmaChangeLastOpened and karmaChangeBatchStart only ever move forward (see
  // UsersRepo.markKarmaChangesChecked), so if either of them ends up in the
  // future, every daily or weekly batch would be treated as a reopening of the
  // current batch, and keep the same start date indefinitely. Ignore them in
  // that case.
  if ((lastOpened && lastOpened > now) || (lastBatchStart && lastBatchStart > now)) {
    lastOpened = null;
    lastBatchStart = null;
  }

  // Greatest date prior to lastOpened at which the time of day matches
  // settings.timeOfDay.
  const nowParts = getZonedParts(now, "GMT");
  const todaysDailyReset = zonedWallTimeToDate({
    year: nowParts.year,
    month: nowParts.month,
    day: nowParts.day,
    hour: Math.floor(settings.timeOfDayGMT),
    minute: 60 * (settings.timeOfDayGMT % 1),
  }, "GMT");

  const lastDailyReset = todaysDailyReset.getTime() > now.getTime()
    ? subtractTime(todaysDailyReset, 1, 'days', 'GMT')
    : todaysDailyReset;

  const previousBatchExists = !!lastBatchStart
  
  switch(settings.updateFrequency) {
    default:
    case "disabled":
      return null;
    case "daily": {
      const oneDayPrior = subtractTime(lastDailyReset, 1, 'days', 'GMT')
      
      // Check whether the last time you opened the menu was in the same batch-period
      const openedBeforeNextBatch = lastOpened && lastOpened >= lastDailyReset

      // If you open the notification menu again before the next batch has started, just return
      // the previous batch
      if (previousBatchExists && openedBeforeNextBatch) {
        // Since we know that we reopened the notifications before the next batch, the last batch
        // will have ended at the last daily reset time
        const lastBatchEnd = lastDailyReset
        // Sanity check in case lastBatchStart is invalid (eg not cleared after a settings change)
        if (lastBatchStart! < lastBatchEnd) {
          return {
            start: lastBatchStart,
            end: lastBatchEnd
          };
        }
      }

      // If you've never opened the menu before, then return the last daily batch, else
      // create batch for all periods that happened since you last opened it
      const startDate = lastOpened ? minDate([oneDayPrior, lastOpened]) : oneDayPrior
      return {
        start: startDate,
        end: lastDailyReset,
      };
    }
    case "weekly": {
      // Target day of the week, as an integer 0-6
      const targetDayOfWeekNum = parseDayOfWeekIndex(settings.dayOfWeekGMT);
      const lastDailyResetDayOfWeekNum = lastDailyReset.getUTCDay();
      
      // Number of days back from today's daily reset to get to a daily reset
      // of the correct day of the week
      const daysOfWeekDifference = ((lastDailyResetDayOfWeekNum - targetDayOfWeekNum) + 7) % 7;
      
      const lastWeeklyReset = subtractTime(lastDailyReset, daysOfWeekDifference, 'days', 'GMT');
      const oneWeekPrior = subtractTime(lastWeeklyReset, 7, 'days', 'GMT');

      // Check whether the last time you opened the menu was in the same batch-period
      const openedBeforeNextBatch = lastOpened && lastOpened >= lastWeeklyReset

      // If you open the notification menu again before the next batch has started, just return
      // the previous batch
      if (previousBatchExists && openedBeforeNextBatch) {
        // Since we know that we reopened the notifications before the next batch, the last batch
        // will have ended at the last daily reset time
        const lastBatchEnd = lastWeeklyReset
        // Sanity check in case lastBatchStart is invalid (eg not cleared after a settings change)
        if (lastBatchStart! < lastBatchEnd) {
          return {
            start: lastBatchStart,
            end: lastBatchEnd
          };
        }
      }

      // If you've never opened the menu before, then return the last daily batch, else
      // create batch for all periods that happened since you last opened it
      const startDate = lastOpened ? minDate([oneWeekPrior, lastOpened]) : oneWeekPrior
      return {
        start: startDate,
        end: lastWeeklyReset,
      };
    }
    case "realtime":
      if (!lastOpened) {
        // If set to realtime and never opened before (eg, you just changed the
        // setting), default to the last 24 hours.
        return {
          start: subtractTime(new Date(), 1, 'days'),
          end: now
        }
      } else {
        return {
          start: lastOpened,
          end: now
        }
      }
  }
}

export function getKarmaChangeNextBatchDate({settings, now}: {
  settings: KarmaChangeSettingsType,
  now: Date,
})
{
  switch(settings.updateFrequency) {
    case "disabled":
    case "realtime":
      return null;
    case "daily":
      const lastDailyBatch = getKarmaChangeDateRange({settings, now});
      const lastDailyReset = lastDailyBatch!.end;
      return addTime(lastDailyReset, 1, 'days', 'GMT');
      
    case "weekly":
      const lastWeeklyBatch = getKarmaChangeDateRange({settings, now});
      const lastWeeklyReset = lastWeeklyBatch!.end;
      return addTime(lastWeeklyReset, 7, 'days', 'GMT');
  }
}
