#!/usr/bin/env node
/**
 * Register the deployed Pages Function as the Telegram webhook and set the
 * small pieces of bot profile that make the chat feel finished.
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

const api = `https://api.telegram.org/bot${token}`;

async function call(method, payload) {
  const response = await fetch(`${api}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) {
    throw new Error(`${method}: ${data?.description ?? response.status}`);
  }
  return data.result;
}

try {
  const result = await call("setWebhook", {
    url: webhookUrl,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
  });

  console.log("Webhook registered:");
  console.log(webhookUrl);
  console.log(result?.description ?? "ok");
} catch (error) {
  console.error(
    "Telegram rejected the webhook:",
    error instanceof Error ? error.message : "unknown error",
  );
  process.exit(1);
}

try {
  await call("setMyCommands", {
    commands: [
      { command: "start", description: "Open File Store" },
      { command: "help", description: "How it works" },
      { command: "privacy", description: "Privacy, plainly" },
    ],
  });
  await call("setMyShortDescription", {
    short_description: "A quiet locker for the files you send yourself.",
  });
  await call("setMyDescription", {
    description:
      "Send a file once. Get an unlisted link you can open later. No account, no public gallery, and your file stays in Telegram.",
  });
  await call("setChatMenuButton", {
    menu_button: { type: "commands" },
  });
  console.log("Bot profile updated: commands, short description, description, menu button.");
} catch (error) {
  console.warn(
    "Webhook is set, but the bot profile update failed:",
    error instanceof Error ? error.message : "unknown error",
  );
}
