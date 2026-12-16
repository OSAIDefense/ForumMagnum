import { passkeyRequest } from "../components/osai/passkeyRequest";

describe("passkeyRequest", () => {
  afterEach(() => jest.restoreAllMocks());

  it("throws the server's message for a refusal", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify({ error: "That passkey isn't on any account here." }), { status: 400 }));
    await expect(passkeyRequest("/login/verify")).rejects.toThrow("That passkey isn't on any account here.");
  });

  it("throws a plain message when the server's answer isn't JSON", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(new Response("", { status: 500 }));
    await expect(passkeyRequest("/login/verify")).rejects.toThrow("Something went wrong. Try again.");
  });

  it("fails when a successful answer isn't JSON", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(new Response("<html></html>", { status: 200 }));
    await expect(passkeyRequest("", "GET")).rejects.toThrow(/not valid JSON/);
  });
});
