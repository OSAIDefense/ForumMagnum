import { getMailgunClient, MAILGUN_DOMAIN } from '../mailgun/mailgunClient';
import type { RenderedEmail } from './renderEmail';

/**
 * Send an email through Resend if RESEND_API_KEY is set, otherwise through
 * Mailgun. Returns true for success or false for failure.
 */
export const sendRenderedEmail = async (email: RenderedEmail): Promise<boolean> => {
  if (email.user?.deleted) {
    // eslint-disable-next-line no-console
    console.error("Attempting to send an email to a deleted user");
    return false;
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey) {
    return sendResendEmail(email, resendApiKey);
  }
  return sendMailgunEmail(email);
}

// Resend rate-limits per team (a few requests a second), and notification
// fan-out sends many emails at once. Retry 429s instead of dropping mail.
const RESEND_MAX_ATTEMPTS = 4;

const sendResendEmail = async (email: RenderedEmail, apiKey: string): Promise<boolean> => {
  const body = JSON.stringify({
    from: email.from,
    to: email.to,
    subject: email.subject,
    text: email.text,
    html: email.html,
  });
  let response: Response;
  for (let attempt = 1; ; attempt++) {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body,
    });
    if (response.status !== 429 || attempt >= RESEND_MAX_ATTEMPTS) break;
    const retryAfterSeconds = Number(response.headers.get("retry-after"));
    const delayMs = retryAfterSeconds > 0 ? retryAfterSeconds * 1000 : attempt * 1000;
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }

  if (!response.ok) {
    // eslint-disable-next-line no-console
    console.error(`Resend rejected email to ${email.to}: ${response.status} ${await response.text()}`);
    return false;
  }
  return true;
}

const sendMailgunEmail = async (email: RenderedEmail): Promise<boolean> => {
  const mailgunClient = getMailgunClient();

  if (!mailgunClient) {
    // eslint-disable-next-line no-console
    console.error("Unable to send email because neither RESEND_API_KEY nor a Mailgun API key is configured");
    return false;
  }

  const result = await mailgunClient.messages.create(MAILGUN_DOMAIN, {
    from: email.from,
    to: email.to,
    subject: email.subject,
    text: email.text,
    html: email.html
  });

  return result.status === 200;
}
