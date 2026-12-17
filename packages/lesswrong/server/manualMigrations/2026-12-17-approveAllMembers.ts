import { registerMigration } from './migrationUtils';
import Users from '@/server/collections/users/collection';
import { updateUser } from '@/server/collections/users/mutations';
import { getAdminTeamAccount } from '@/server/utils/adminTeamAccount';
import { computeContextFromUser } from '@/server/vulcan-lib/apollo-server/context';
import { createAnonymousContext } from '@/server/vulcan-lib/createContexts';
import { userIsBanned } from '@/server/loginTokens';

// With member review off (memberReviewSetting), approves every member nobody
// reviewed and empties the review queue. Each approval goes through updateUser,
// whose approval callback releases the member's held-back posts and comments and
// sends the notifications they never sent. Banned and deleted members stay as
// they are.
export default registerMigration({
  name: "approveAllMembers",
  dateWritten: "2026-12-17",
  idempotent: true,
  action: async () => {
    const anonymousContext = createAnonymousContext();
    const adminTeamAccount = await getAdminTeamAccount(anonymousContext);
    if (!adminTeamAccount) {
      throw new Error("approveAllMembers approves as the admin team account, but the adminAccount setting is empty");
    }
    const adminContext = computeContextFromUser({ user: adminTeamAccount, isSSR: false, forumType: anonymousContext.forumType });

    const members = await Users.find({
      $or: [{ reviewedByUserId: null }, { needsReview: true }],
      deleted: { $ne: true },
    }).fetch();
    for (const member of members) {
      if (userIsBanned(member)) continue;
      await updateUser({
        selector: { _id: member._id },
        data: {
          reviewedByUserId: member.reviewedByUserId ?? adminTeamAccount._id,
          reviewedAt: member.reviewedAt ?? new Date(),
          needsReview: false,
        },
      }, adminContext);
    }
  },
});
