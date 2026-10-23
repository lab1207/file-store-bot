/// <reference types="@cloudflare/workers-types" />

export type Env = {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_BOT_USERNAME?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  FILES_KV: KVNamespace;
};

export type StoredType =
  | "document"
  | "video"
  | "photo"
  | "audio"
  | "animation";

export type StoredFile = {
  fileId: string;
  type: StoredType;
  createdAt: string;
};

type TelegramFile = {
  file_id?: string;
  file_name?: string;
  mime_type?: string;
};

type TelegramPhoto = {
  file_id?: string;
  width?: number;
  height?: number;
};

export type TelegramMessage = {
  chat?: { id?: number | string };
  text?: string;
  document?: TelegramFile;
  video?: TelegramFile;
  audio?: TelegramFile;
  animation?: TelegramFile;
  photo?: TelegramPhoto[];
};

export type TelegramUpdate = {
  update_id?: number;
  message?: TelegramMessage;
};

type TelegramResponse<T> = {
  ok?: boolean;
  result?: T;
  description?: string;
};

export type BotIdentity = {
  id?: number;
  username?: string;
  first_name?: string;
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function makeKey(): string {
  const alphabet =
    "23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

async function telegramCall<T>(
  token: string,
  method: string,
  payload: Record<string, unknown>,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(`Telegram ${method} request failed.`);
  }

  let data: TelegramResponse<T> | null = null;
  try {
    data = (await response.json()) as TelegramResponse<T>;
  } catch {
    // Telegram sometimes returns a plain error page at the edge.
  }

  if (!response.ok || !data?.ok) {
    throw new Error(data?.description || `Telegram ${method} failed.`);
  }

  return data.result as T;
}

export async function getMe(token: string): Promise<BotIdentity> {
  return telegramCall<BotIdentity>(token, "getMe", {});
}

export async function getBotUsername(env: Env): Promise<string> {
  const configured = env.TELEGRAM_BOT_USERNAME?.trim();
  if (configured) return configured;

  if (!env.TELEGRAM_BOT_TOKEN) {
    throw new Error("Telegram bot token is not configured.");
  }
  const me = await getMe(env.TELEGRAM_BOT_TOKEN);
  if (!me.username) {
    throw new Error("Telegram did not return a bot username.");
  }
  return me.username;
}

export async function sendMessage(
  token: string,
  chatId: string,
  text: string,
): Promise<void> {
  await telegramCall(token, "sendMessage", {
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
  });
}

export async function sendStoredFile(
  token: string,
  chatId: string,
  file: StoredFile,
): Promise<void> {
  const methodByType: Record<StoredType, string> = {
    document: "sendDocument",
    video: "sendVideo",
    photo: "sendPhoto",
    audio: "sendAudio",
    animation: "sendAnimation",
  };

  const fieldByType: Record<StoredType, string> = {
    document: "document",
    video: "video",
    photo: "photo",
    audio: "audio",
    animation: "animation",
  };

  await telegramCall(token, methodByType[file.type], {
    chat_id: chatId,
    [fieldByType[file.type]]: file.fileId,
  });
}

export function extractFile(
  message: TelegramMessage,
): { fileId: string; type: StoredType } | null {
  if (message.document?.file_id) {
    return { fileId: message.document.file_id, type: "document" };
  }
  if (message.video?.file_id) {
    return { fileId: message.video.file_id, type: "video" };
  }
  if (message.audio?.file_id) {
    return { fileId: message.audio.file_id, type: "audio" };
  }
  if (message.animation?.file_id) {
    return { fileId: message.animation.file_id, type: "animation" };
  }
  if (message.photo?.length) {
    const largest = [...message.photo].sort(
      (a, b) =>
        (b.width ?? 0) * (b.height ?? 0) -
        (a.width ?? 0) * (a.height ?? 0),
    )[0];
    if (largest?.file_id) {
      return { fileId: largest.file_id, type: "photo" };
    }
  }
  return null;
}

function commandOf(text: string): string {
  return text.trim().split(/\s+/)[0]?.split("@")[0]?.toLowerCase() ?? "";
}

function payloadOf(text: string): string {
  return text.trim().split(/\s+/)[1] ?? "";
}

const WELCOME = `FILE STORE BOT

Send me a document, video, photo, or audio file.
I keep a pointer in Cloudflare KV and return a deep link that asks me to send it again.

Commands
/start — this note
/help — how the store works`;

const HELP = `HOW THE STORE WORKS

1. Send a supported file.
2. I store a Telegram file pointer in Cloudflare KV.
3. I reply with an unlisted deep link.
4. Opening that link asks me to send the file again.

The file bytes stay in Telegram. The KV record holds only the file ID, type, and creation time.

Links are unlisted, not secret. Anyone with a link can ask me to send the file.`;

async function handleStart(
  env: Env,
  token: string,
  chatId: string,
  text: string,
): Promise<void> {
  const payload = payloadOf(text);
  if (!payload) {
    await sendMessage(token, chatId, WELCOME);
    return;
  }

  if (!/^[A-Za-z0-9_-]{6,32}$/.test(payload)) {
    await sendMessage(
      token,
      chatId,
      "That link does not look complete. Ask for a new deep link.",
    );
    return;
  }

  const record = (await env.FILES_KV.get(`file:${payload}`, "json")) as
    | StoredFile
    | null;
  if (!record) {
    await sendMessage(
      token,
      chatId,
      "That file is not in the store. The link may be mistyped, or the file was never saved.",
    );
    return;
  }

  await sendStoredFile(token, chatId, record);
}

export async function handleUpdate(
  env: Env,
  update: TelegramUpdate,
): Promise<void> {
  const message = update.message;
  const chatId = message?.chat?.id;
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  if (!message || chatId === undefined || chatId === null || !token) return;

  const chat = String(chatId);
  const text = typeof message.text === "string" ? message.text.trim() : "";
  const command = commandOf(text);

  if (command === "/start") {
    await handleStart(env, token, chat, text);
    return;
  }

  if (command === "/help" || command === "/about") {
    await sendMessage(token, chat, HELP);
    return;
  }

  if (command.startsWith("/")) {
    await sendMessage(
      token,
      chat,
      "I do not know that command. Send /help, or send a document, video, photo, or audio file to store it.",
    );
    return;
  }

  const file = extractFile(message);
  if (!file) {
    await sendMessage(
      token,
      chat,
      "Send a document, video, photo, or audio file to create a deep link. /help explains the store.",
    );
    return;
  }

  const key = makeKey();
  const record: StoredFile = {
    fileId: file.fileId,
    type: file.type,
    createdAt: new Date().toISOString(),
  };
  await env.FILES_KV.put(`file:${key}`, JSON.stringify(record));

  const username = await getBotUsername(env);
  const link = `https://t.me/${username}?start=${key}`;
  await sendMessage(
    token,
    chat,
    `STORED.

${link}

Anyone with this link can ask me to send the file. The file stays in Telegram.`,
  );
}
