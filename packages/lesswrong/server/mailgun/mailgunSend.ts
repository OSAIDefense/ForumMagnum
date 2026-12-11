import type { ForumTypeString } from '@/lib/instanceSettings';
import { getSiteUrl } from "@/lib/vulcan-lib/utils";
import type { MailgunMessageData } from "mailgun.js/definitions";
import { getMailgunClient, MAILGUN_DOMAIN } from "./mailgunClient";

export function renderUnsubscribeLinkTemplateForBulk(htmlOrText: string): string {
  return htmlOrText.replaceAll("{{unsubscribeUrl}}", "%recipient.unsubscribeUrl%");
}

export function getUnsubscribeAllUrlFromToken(token: string, forumType: ForumTypeString): string {
  const prefix = getSiteUrl(forumType).slice(0, -1);
  return `${prefix}/emailToken/${token}`;
}

export async function sendMailgunBatchEmail(args: {
  subject: string;
  html?: string | null;
  text?: string | null;
  to: string[]; // recipient emails
  recipientVariables: Record<string, { unsubscribeUrl: string }>;
  from?: string;
}): Promise<{ ok: boolean; status: number; json: unknown }> {
  if (process.env.RESEND_API_KEY) {
    return sendResendBatchEmail(args, process.env.RESEND_API_KEY);
  }
  const client = getMailgunClient();
  if (!client) {
    throw new Error("Neither RESEND_API_KEY nor MAILGUN_LESSWRONG_API_KEY is set");
  }
  const from = args.from ?? (process.env.private_defaultEmail ?? "hello@world.com");

  try {
    // At least one of text or html must be provided
    if (!args.text && !args.html) {
      throw new Error("Either text or html must be provided");
    }

    // Build the message data with at least text or html
    // The MailgunMessageData type requires at least one content field, which we guarantee above
    const messageData = {
      from,
      to: args.to,
      subject: args.subject,
      ...(args.text ? { text: args.text } : {}),
      ...(args.html ? { html: args.html } : {}),
      "recipient-variables": JSON.stringify(args.recipientVariables),
    } as MailgunMessageData;

    const result = await client.messages.create(MAILGUN_DOMAIN, messageData);

    return { ok: true, status: result.status, json: result };
  } catch (e) {
    // Extract status and response from the error if available
    let status = 500;
    let json: unknown = null;

    if (e && typeof e === "object") {
      if ("status" in e && typeof e.status === "number") {
        status = e.status;
      }
      if ("message" in e) {
        json = { error: e.message };
      }
    }

    return { ok: false, status, json };
  }
}

// Resend's batch endpoint takes at most 100 messages per request.
const RESEND_BATCH_LIMIT = 100;

/**
 * Resend has no recipient variables, so each recipient gets their own
 * message with the Mailgun-style %recipient.unsubscribeUrl% placeholder
 * filled in.
 */
async function sendResendBatchEmail(args: {
  subject: string;
  html?: string | null;
  text?: string | null;
  to: string[];
  recipientVariables: Record<string, { unsubscribeUrl: string }>;
  from?: string;
}, apiKey: string): Promise<{ ok: boolean; status: number; json: unknown }> {
  if (!args.text && !args.html) {
    throw new Error("Either text or html must be provided");
  }
  const from = args.from ?? process.env.private_defaultEmail;
  if (!from) {
    throw new Error("private_defaultEmail is not set");
  }
  const fill = (template: string, email: string) =>
    template.replaceAll("%recipient.unsubscribeUrl%", args.recipientVariables[email]?.unsubscribeUrl ?? "");

  const results: unknown[] = [];
  for (let i = 0; i < args.to.length; i += RESEND_BATCH_LIMIT) {
    const messages = args.to.slice(i, i + RESEND_BATCH_LIMIT).map(email => ({
      from,
      to: [email],
      subject: args.subject,
      ...(args.text ? { text: fill(args.text, email) } : {}),
      ...(args.html ? { html: fill(args.html, email) } : {}),
    }));
    const response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      return { ok: false, status: response.status, json };
    }
    results.push(json);
  }
  return { ok: true, status: 200, json: results };
}
