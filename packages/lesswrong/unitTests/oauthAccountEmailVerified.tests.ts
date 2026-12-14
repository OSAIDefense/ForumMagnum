import { assertAccountEmailVerified, UnverifiedAccountEmailError } from '../server/authentication/conflictingAccountsError';

const userWithEmails = (emails: Array<{ address: string, verified: boolean }> | null) =>
  ({ _id: 'u1', emails }) as unknown as DbUser;

describe("assertAccountEmailVerified", () => {
  it("allows linking when the account verified the email", () => {
    const user = userWithEmails([{ address: 'ada@example.com', verified: true }]);
    expect(() => assertAccountEmailVerified(user, 'ada@example.com')).not.toThrow();
  });

  it("ignores case when matching the email", () => {
    const user = userWithEmails([{ address: 'Ada@Example.com', verified: true }]);
    expect(() => assertAccountEmailVerified(user, 'ada@example.com')).not.toThrow();
  });

  it("refuses when the account never verified the email", () => {
    const user = userWithEmails([{ address: 'ada@example.com', verified: false }]);
    expect(() => assertAccountEmailVerified(user, 'ada@example.com')).toThrow(UnverifiedAccountEmailError);
  });

  it("refuses when only a different email is verified", () => {
    const user = userWithEmails([{ address: 'other@example.com', verified: true }]);
    expect(() => assertAccountEmailVerified(user, 'ada@example.com')).toThrow(UnverifiedAccountEmailError);
  });

  it("refuses when the account has no emails", () => {
    expect(() => assertAccountEmailVerified(userWithEmails(null), 'ada@example.com')).toThrow(UnverifiedAccountEmailError);
  });
});
