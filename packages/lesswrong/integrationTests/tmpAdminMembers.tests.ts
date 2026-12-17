import "./integrationTestSetup";
import { createDummyUser } from "./utils";
import { runQuery } from "../server/vulcan-lib/query";

// Temporary proof for #135. Not committed.

const query = `
  query {
    users(selector: { LWUsersAdmin: {} }, limit: 10000) {
      results { _id slug username displayName email createdAt karma postCount commentCount banned deleted needsReview }
    }
  }
`;

type Row = { _id: string, email: string | null, needsReview: boolean | null };

async function rowsFor(currentUser: DbUser): Promise<Row[]> {
  const result = await runQuery(query, {}, { currentUser });
  return result.data.users.results;
}

describe("the /admin/members query", () => {
  it("gives admins and moderators every account with email; members get no email or review flag", async () => {
    const admin = await createDummyUser({ isAdmin: true });
    const moderator = await createDummyUser({ groups: ["sunshineRegiment"] });
    const member = await createDummyUser();
    const flagged = await createDummyUser({ needsReview: true });

    const asAdmin = await rowsFor(admin);
    const flaggedRow = asAdmin.find(row => row._id === flagged._id);
    expect(asAdmin.length).toBeGreaterThanOrEqual(4);
    expect(flaggedRow?.email).toBe(flagged.email);
    expect(flaggedRow?.needsReview).toBe(true);

    const asModerator = await rowsFor(moderator);
    expect(asModerator.find(row => row._id === flagged._id)?.email).toBe(flagged.email);

    const asMember = await rowsFor(member);
    const others = asMember.filter(row => row._id !== member._id);
    expect(others.length).toBeGreaterThanOrEqual(3);
    expect(others.every(row => row.email === null && row.needsReview === null)).toBe(true);
  });
});
