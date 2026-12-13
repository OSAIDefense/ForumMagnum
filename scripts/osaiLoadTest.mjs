// Open-loop load test for a Vercel deployment: sends page loads at a fixed
// rate per step and records time to first byte, full load time and status.
// Each page load is the HTML plus one /analyticsEvent call; it does not replay
// the browser's GraphQL calls. See PERFORMANCE.md for how to run it safely.
//
// Usage (from a directory linked to the Vercel project):
//   vercel env run -- node scripts/osaiLoadTest.mjs <deploymentUrl> <rate:minutes,...> <out.jsonl>
//   e.g. ... https://osaidefense-abc123-osaidefense.vercel.app 50:3,100:3,200:3,400:3 ramp.jsonl
// `vercel env run` provides VERCEL_OIDC_TOKEN, which gets past preview
// deployment protection.
import { appendFileSync, writeFileSync } from "node:fs";

const [base, stepsArg, out] = process.argv.slice(2);
const token = process.env.VERCEL_OIDC_TOKEN;
if (!base || !stepsArg || !out) {
  throw new Error("usage: osaiLoadTest.mjs <deploymentUrl> <rate:minutes,...> <out.jsonl>");
}
if (!token) {
  throw new Error("VERCEL_OIDC_TOKEN is not set: run this through `vercel env run --`");
}

const steps = stepsArg.split(",").map((step) => {
  const [rate, minutes] = step.split(":").map(Number);
  return { rate, minutes };
});

// Weighted roughly like production page traffic on 2026-12-13.
const pages = [
  ["/", 25],
  ["/posts/dqh27eYqBw7REdYfS/welcome-to-the-osai-defense-forum", 8],
  ["/posts/Df7waCnbPZGLmFhCA/trace-act-and-who-to-target", 8],
  ["/posts/psvyAGffAwfEJQ4bS", 6],
  ["/posts/GYXPEWLm3qDfE2BBG", 6],
  ["/posts/FoCwmT5yWmnqGMjfh", 4],
  ["/posts/meMHPPb5yG85LZ5Rx", 4],
  ["/w/model-weights", 6],
  ["/w/legislation-and-policy", 6],
  ["/w/regulatory-capture", 4],
  ["/wikitags/all", 5],
  ["/library", 4],
  ["/allPosts", 4],
  ["/users/osai-defense", 4],
  ["/about", 3],
  ["/faq", 3],
];
const totalWeight = pages.reduce((sum, [, weight]) => sum + weight, 0);
const pickPage = () => {
  let remaining = Math.random() * totalWeight;
  for (const [path, weight] of pages) {
    remaining -= weight;
    if (remaining < 0) return path;
  }
  return pages[0][0];
};

const headers = { "x-vercel-trusted-oidc-idp-token": token, "user-agent": "osai-loadtest/1" };

async function timed(step, kind, path, init) {
  const startedAt = performance.now();
  const record = { t: new Date().toISOString(), step, kind, path };
  try {
    const response = await fetch(base + path, {
      ...init,
      headers: { ...headers, ...init?.headers },
      signal: AbortSignal.timeout(60_000),
    });
    record.ttfb = Math.round(performance.now() - startedAt);
    await response.arrayBuffer();
    record.total = Math.round(performance.now() - startedAt);
    record.status = response.status;
    record.cache = response.headers.get("x-vercel-cache");
  } catch (error) {
    record.error = String(error?.name ?? error);
    record.total = Math.round(performance.now() - startedAt);
  }
  appendFileSync(out, JSON.stringify(record) + "\n");
}

async function visit(step) {
  const path = pickPage();
  await timed(step, "page", path);
  const now = new Date().toISOString();
  await timed(step, "analytics", "/analyticsEvent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ now, events: [{ type: "pageLoad", timestamp: now, props: { path } }] }),
  });
}

writeFileSync(out, "");
const inflight = new Set();
for (const [index, { rate, minutes }] of steps.entries()) {
  const label = `${rate}/min`;
  // eslint-disable-next-line no-console
  console.log(`${new Date().toISOString()} step ${index + 1}: ${label} for ${minutes} min`);
  const gapMs = 60_000 / rate;
  const endAt = Date.now() + minutes * 60_000;
  let next = Date.now();
  // Open loop: send on schedule even when responses slow down, as real visitors do.
  while (Date.now() < endAt) {
    const pending = visit(label).finally(() => inflight.delete(pending));
    inflight.add(pending);
    next += gapMs;
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, next - Date.now())));
  }
}
await Promise.all(inflight);
// eslint-disable-next-line no-console
console.log(`${new Date().toISOString()} done`);
