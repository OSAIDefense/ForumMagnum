import { startRegistration, type PublicKeyCredentialCreationOptionsJSON } from '@simplewebauthn/browser';

export async function passkeyRequest<T>(path: string, method: "GET" | "POST" | "DELETE" = "POST", body?: unknown): Promise<T> {
  const response = await fetch(`/auth/passkey${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error ?? "Something went wrong. Try again.");
  }
  return response.json();
}

/** Adds a passkey to the signed-in member's account: the server's options, the browser's prompt, then the server's check. */
export async function registerPasskey(): Promise<void> {
  const optionsJSON = await passkeyRequest<PublicKeyCredentialCreationOptionsJSON>("/register/options");
  const response = await startRegistration({ optionsJSON });
  await passkeyRequest("/register/verify", "POST", response);
}

/** What to show for a failed passkey action. */
export function errorMessage(error: unknown): string {
  // Browsers report a cancelled, timed-out or refused prompt as the same error,
  // with a technical message, so all three get one plain sentence.
  if (error instanceof Error && error.name === "NotAllowedError") {
    return "The passkey prompt closed before it finished. Try again.";
  }
  return error instanceof Error ? error.message : String(error);
}
