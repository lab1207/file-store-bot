/// <reference types="@cloudflare/workers-types" />
import {
  getMe,
  json,
  type BotIdentity,
  type Env,
} from "../_lib";

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const configuredUsername = env.TELEGRAM_BOT_USERNAME?.trim() || null;

  let botActive = false;
  let botUsername = configuredUsername;
  let reason: string | undefined;

  if (!token) {
    reason = "token_missing";
  } else {
    try {
      const me = (await getMe(token)) as BotIdentity;
      botActive = Boolean(me.username);
      botUsername = me.username || configuredUsername;
      if (!botActive) reason = "username_missing";
    } catch {
      reason = "bot_unavailable";
    }
  }

  return json({
    botActive,
    botUsername,
    storage: "Cloudflare KV",
    storageReady: Boolean(env.FILES_KV),
    webhookSecretConfigured: Boolean(env.TELEGRAM_WEBHOOK_SECRET),
    webhookPath: "/api/telegram",
    checkedAt: new Date().toISOString(),
    ...(reason ? { reason } : {}),
  });
};
