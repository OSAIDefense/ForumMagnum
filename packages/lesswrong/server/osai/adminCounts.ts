import gql from "graphql-tag";
import { userIsAdminOrMod } from "@/lib/vulcan-users/permissions";
import { getSqlClientOrThrow } from "@/server/sql/sqlClient";
import { getViewableCommentsSelector, getViewablePostsSelector } from "@/server/repos/helpers";

// The numbers at the top of /admin (components/osai/OsaiAdminHome.tsx). Posts
// and comments count what readers can see, with the same selectors the feeds use.

export const osaiAdminCountsGraphQLTypeDefs = gql`
  type OsaiAdminCounts {
    members: Int!
    newMembers: Int!
    posts: Int!
    newPosts: Int!
    comments: Int!
    newComments: Int!
    openReports: Int!
    passkeys: Int!
  }
  extend type Query {
    osaiAdminCounts: OsaiAdminCounts!
  }
`;

export const osaiAdminCountsGraphQLQueries = {
  async osaiAdminCounts(_root: void, _args: {}, context: ResolverContext) {
    if (!userIsAdminOrMod(context.currentUser)) {
      throw new Error("Only admins and moderators can see the admin counts");
    }
    return getSqlClientOrThrow("read").one(`
      -- osaiAdminCounts
      SELECT
        (SELECT COUNT(*) FROM "Users" WHERE NOT "deleted")::INT AS "members",
        (SELECT COUNT(*) FROM "Users" WHERE NOT "deleted" AND "createdAt" > NOW() - INTERVAL '7 days')::INT AS "newMembers",
        (SELECT COUNT(*) FROM "Posts" WHERE ${getViewablePostsSelector()})::INT AS "posts",
        (SELECT COUNT(*) FROM "Posts" WHERE ${getViewablePostsSelector()} AND "postedAt" > NOW() - INTERVAL '7 days')::INT AS "newPosts",
        (SELECT COUNT(*) FROM "Comments" WHERE NOT "deleted" AND ${getViewableCommentsSelector()})::INT AS "comments",
        (SELECT COUNT(*) FROM "Comments" WHERE NOT "deleted" AND ${getViewableCommentsSelector()} AND "postedAt" > NOW() - INTERVAL '7 days')::INT AS "newComments",
        (SELECT COUNT(*) FROM "Reports" WHERE "closedAt" IS NULL)::INT AS "openReports",
        (SELECT COUNT(*) FROM "Passkeys")::INT AS "passkeys"
    `);
  },
};
