/// <reference types="@cloudflare/workers-types" />
import {
  handleUpdate,
  json,
  type Env,
  type TelegramUpdate,
} from "../_lib";

export const onRequestGet: PagesFunction<Env> = () =>
  json(
    {
      error: "webhook_post_only",
      message:
        "This is the Telegram webhook endpoint. Telegram sends POST requests here.",
    },
    405,
  );

export const onRequestPost: PagesFunction<Env> = async ({
  request,
  env,
}) => {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const secret = env.TELEGRAM_WEBHOOK_SECRET?.trim();

  if (!token || !secret) {
    return json(
      {
        error: "webhook_not_configured",
        message:
          "TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET must both be configured.",
      },
      503,
    );
  }

  const provided = request.headers.get("x-telegram-bot-api-secret-token");
  if (provided !== secret) {
    return json({ error: "unauthorized" }, 401);
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  try {
    await handleUpdate(env, update);
  } catch (error) {
    console.error(
      "Telegram update failed:",
      error instanceof Error ? error.message : "unknown error",
    );
  }

  // Always acknowledge the webhook so Telegram does not retry a handled update.
  return json({ ok: true });
};
