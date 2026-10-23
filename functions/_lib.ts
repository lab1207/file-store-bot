/// <reference types="@cloudflare/workers-types" />

export type Env = {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_BOT_USERNAME?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  PUBLIC_BASE_URL?: string;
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

export type TelegramCallbackQuery = {
  id?: string;
  data?: string;
  message?: {
    chat?: { id?: number | string };
  };
};

export type TelegramUpdate = {
  update_id?: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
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

type InlineKeyboardButton = {
  text: string;
  url?: string;
  callback_data?: string;
};

type InlineKeyboard = {
  inline_keyboard: InlineKeyboardButton[][];
};

type SendOptions = {
  replyMarkup?: InlineKeyboard;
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
  options: SendOptions = {},
): Promise<void> {
  await telegramCall(token, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(options.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
  });
}

export async function sendPhoto(
  token: string,
  chatId: string,
  photoUrl: string,
  caption: string,
  options: SendOptions = {},
): Promise<void> {
  await telegramCall(token, "sendPhoto", {
    chat_id: chatId,
    photo: photoUrl,
    caption,
    parse_mode: "HTML",
    ...(options.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
  });
}

export async function answerCallbackQuery(
  token: string,
  callbackQueryId: string,
): Promise<void> {
  await telegramCall(token, "answerCallbackQuery", {
    callback_query_id: callbackQueryId,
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
    caption: "Here it is — from your locker.",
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

function publicBaseUrl(env: Env): string {
  const configured = env.PUBLIC_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return "https://file-store-bot-ez4.pages.dev";
}

function welcomeMarkup(): InlineKeyboard {
  return {
    inline_keyboard: [
      [
        { text: "How it works", callback_data: "help" },
        { text: "Privacy", callback_data: "privacy" },
      ],
    ],
  };
}

function helpMarkup(): InlineKeyboard {
  return {
    inline_keyboard: [
      [{ text: "Privacy", callback_data: "privacy" }],
    ],
  };
}

function privacyMarkup(): InlineKeyboard {
  return {
    inline_keyboard: [
      [{ text: "How it works", callback_data: "help" }],
    ],
  };
}

function storedMarkup(link: string): InlineKeyboard {
  return {
    inline_keyboard: [
      [
        { text: "Open my file", url: link },
        { text: "How it works", callback_data: "help" },
      ],
    ],
  };
}

const WELCOME = `<b>File Store</b>
A quiet locker for the files you send yourself.

Send me a document, video, photo, or audio file. I'll send back a link you can open whenever you need it.

No account. No public gallery. Your file stays in Telegram.`;

const HELP = `<b>How to use File Store</b>
1. Send me a file.
2. Save the link I send back.
3. Open the link whenever you want the file again.

<b>What I can hold</b>
Documents · videos · photos · audio

<b>Good to know</b>
• No account needed.
• No public gallery.
• Anyone with your link can open it, so keep it like a key.`;

const PRIVACY = `<b>Privacy, plainly</b>
Your file stays in Telegram. I don't keep a copy, and there is no public gallery.

Your link is unlisted, not secret. Anyone who has it can open the file, so treat it like a key.`;

async function sendWelcome(
  env: Env,
  token: string,
  chatId: string,
): Promise<void> {
  const base = publicBaseUrl(env);
  const options: SendOptions = { replyMarkup: welcomeMarkup() };

  try {
    await sendPhoto(
      token,
      chatId,
      `${base}/bot-cover.png?v=1`,
      WELCOME,
      options,
    );
  } catch {
    // If Telegram cannot fetch the cover, the welcome still works as text.
    await sendMessage(token, chatId, WELCOME, options);
  }
}

async function handleCallback(
  env: Env,
  token: string,
  query: TelegramCallbackQuery,
): Promise<void> {
  const chatId = query.message?.chat?.id;
  if (query.id) {
    try {
      await answerCallbackQuery(token, query.id);
    } catch {
      // The callback can still produce a useful message if the spinner fails.
    }
  }
  if (chatId === undefined || chatId === null) return;

  const chat = String(chatId);
  if (query.data === "help") {
    await sendMessage(token, chat, HELP, { replyMarkup: helpMarkup() });
    return;
  }
  if (query.data === "privacy") {
    await sendMessage(token, chat, PRIVACY, { replyMarkup: privacyMarkup() });
    return;
  }
  await sendMessage(token, chat, "Use /help to see what I can do.");
}

async function handleStart(
  env: Env,
  token: string,
  chatId: string,
  text: string,
): Promise<void> {
  const payload = payloadOf(text);
  if (!payload) {
    await sendWelcome(env, token, chatId);
    return;
  }

  if (!/^[A-Za-z0-9_-]{6,32}$/.test(payload)) {
    await sendMessage(
      token,
      chatId,
      "That link looks incomplete. Send the file again to get a fresh link.",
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
      "That link doesn't match a saved file. Send the file again to get a fresh link.",
    );
    return;
  }

  await sendStoredFile(token, chatId, record);
}

export async function handleUpdate(
  env: Env,
  update: TelegramUpdate,
): Promise<void> {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;

  if (update.callback_query) {
    await handleCallback(env, token, update.callback_query);
    return;
  }

  const message = update.message;
  const chatId = message?.chat?.id;
  if (!message || chatId === undefined || chatId === null) return;

  const chat = String(chatId);
  const text = typeof message.text === "string" ? message.text.trim() : "";
  const command = commandOf(text);

  if (command === "/start") {
    await handleStart(env, token, chat, text);
    return;
  }

  if (command === "/help" || command === "/about") {
    await sendMessage(token, chat, HELP, { replyMarkup: helpMarkup() });
    return;
  }

  if (command === "/privacy") {
    await sendMessage(token, chat, PRIVACY, {
      replyMarkup: privacyMarkup(),
    });
    return;
  }

  if (command.startsWith("/")) {
    await sendMessage(
      token,
      chat,
      "I don't know that command. Try /help, or send a file to store one.",
      { replyMarkup: welcomeMarkup() },
    );
    return;
  }

  const file = extractFile(message);
  if (!file) {
    await sendMessage(
      token,
      chat,
      "Send me a document, video, photo, or audio file and I'll make your link.",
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
    `<b>Saved.</b>
Your link is ready.

<code>${link}</code>

Open it whenever you need the file again. Anyone with the link can use it, so keep it somewhere safe.`,
    { replyMarkup: storedMarkup(link) },
  );
}
