/** Calls a route in app/auth/passkey. Throws the route's error message. */
export async function passkeyRequest<T>(path: string, method: "GET" | "POST" | "DELETE" = "POST", body?: unknown): Promise<T> {
  const response = await fetch(`/auth/passkey${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error);
  }
  return data;
}

/** What to show for a failed passkey action. Null when the member cancelled the browser's prompt. */
export function errorMessage(error: unknown): string | null {
  if (error instanceof Error && error.name === "NotAllowedError") {
    return null;
  }
  return error instanceof Error ? error.message : String(error);
}
