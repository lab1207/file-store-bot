#!/usr/bin/env node
/**
 * Register the deployed Pages Function as the Telegram webhook.
 *
 * Required environment:
 *   TELEGRAM_BOT_TOKEN
 *   WEBHOOK_URL              e.g. https://file-store-bot-ez4.pages.dev/api/telegram
 *   TELEGRAM_WEBHOOK_SECRET  same value configured in Pages secrets
 */
const token = process.env.TELEGRAM_BOT_TOKEN;
const webhookUrl = process.env.WEBHOOK_URL;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

if (!token || !webhookUrl || !secret) {
  console.error(
    "Set TELEGRAM_BOT_TOKEN, WEBHOOK_URL, and TELEGRAM_WEBHOOK_SECRET before running this script.",
  );
  process.exit(1);
}

if (!webhookUrl.startsWith("https://")) {
  console.error("WEBHOOK_URL must use https.");
  process.exit(1);
}

const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    url: webhookUrl,
    secret_token: secret,
    allowed_updates: ["message"],
  }),
});

const data = await response.json().catch(() => null);
if (!response.ok || !data?.ok) {
  console.error("Telegram rejected the webhook:", data?.description ?? response.status);
  process.exit(1);
}

console.log("Webhook registered:");
console.log(webhookUrl);
console.log(data.result?.description ?? "ok");
