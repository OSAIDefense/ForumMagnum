import AbstractRepo from "./AbstractRepo";
import PasskeyChallenges from "../collections/passkeyChallenges/collection";
import { recordPerfMetrics } from "./perfMetricWrapper";

class PasskeyChallengesRepo extends AbstractRepo<"PasskeyChallenges"> {
  constructor() {
    super(PasskeyChallenges);
  }

  /**
   * Atomically delete a challenge issued to `userId` (null for sign-in) after
   * `issuedAfter`. Returns whether it existed, so each challenge works once.
   */
  async consume(challenge: string, userId: string | null, issuedAfter: Date): Promise<boolean> {
    const row = await this.oneOrNone(`
      -- PasskeyChallengesRepo.consume
      DELETE FROM "PasskeyChallenges"
      WHERE "challenge" = $(challenge)
        AND "userId" IS NOT DISTINCT FROM $(userId)
        AND "createdAt" > $(issuedAfter)
      RETURNING *
    `, { challenge, userId, issuedAfter });
    return row !== null;
  }
}

recordPerfMetrics(PasskeyChallengesRepo);

export default PasskeyChallengesRepo;
