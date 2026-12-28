import { registerMigration, forEachDocumentBatchInCollection } from './migrationUtils';
import { Posts } from '../../server/collections/posts/collection';
import { postStatuses } from '../../lib/collections/posts/constants';
import { parseDateInTimeZone, parseStrictDateString, subtractTime } from '@/lib/utils/dates';
import { ForumOptions, forumSelect, forumTypeSetting } from '../../lib/forumTypeUtils';

export const LOW_KARMA_THRESHOLD = 5

const dateFormat = 'YYYY-MM-DD'
const launchDateByForum: ForumOptions<string> = {
  LessWrong: 'TODO', // lw-look-here
  AlignmentForum: "Don't",
  EAForum: '2014-09-10',
  default: "ahhhhh",
}
const launchDate = () => forumSelect(launchDateByForum, forumTypeSetting.get())

export function makeLowKarmaSelector (karmaThreshold: number): MongoSelector<DbPost> {
  return {
    postedAt: {
      $gt: parseDateInTimeZone(launchDate(), 'UTC'),
      $lt: subtractTime(new Date(), 1, 'year', 'UTC')
    },
    isEvent: {$ne: true},
    isFuture: false,
    draft: false,
    baseScore: {$lt: karmaThreshold},
    status: postStatuses.STATUS_APPROVED, // Others are not shown
  }
}

export default registerMigration({
  name: "noIndexLowKarma",
  dateWritten: "2020-05-13",
  idempotent: true,
  action: async () => {
    if (!parseStrictDateString(launchDate(), [dateFormat])) {
      throw new Error('Need to specify launch date for this forum')
    }
    await forEachDocumentBatchInCollection({
      collection: Posts,
      batchSize: 100,
      filter: makeLowKarmaSelector(LOW_KARMA_THRESHOLD),
      callback: async (posts: Array<DbPost>) => {
        // eslint-disable-next-line no-console
        console.log("Migrating post batch");
        const changes = posts.map(post => ({
          updateOne: {
            filter: { _id: post._id },
            update: {$set: {noIndex: true}}
          }
        }))
        await Posts.rawCollection().bulkWrite(changes, { ordered: false });
      }
    });
  }
});
