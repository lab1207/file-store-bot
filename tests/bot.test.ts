import assert from "node:assert/strict";
import test from "node:test";
import {
  extractFile,
  handleUpdate,
  makeKey,
  type Env,
} from "../functions/_lib.ts";

type Sent = {
  method: string;
  body: Record<string, unknown>;
};

function memoryKv(): KVNamespace {
  const values = new Map<string, string>();
  return {
    get: async (key: string, type?: string) => {
      const value = values.get(key);
      if (value === undefined) return null;
      return type === "json" ? JSON.parse(value) : value;
    },
    put: async (key: string, value: string) => {
      values.set(key, value);
    },
    list: async () => ({
      keys: [...values.keys()].map((name) => ({ name })),
      list_complete: true,
    }),
    delete: async (key: string) => {
      values.delete(key);
    },
    getWithMetadata: async () => ({ value: null, metadata: null }),
  } as unknown as KVNamespace;
}

function testEnv(): Env {
  return {
    TELEGRAM_BOT_TOKEN: "test-token",
    TELEGRAM_BOT_USERNAME: "filestorebot_bot",
    TELEGRAM_WEBHOOK_SECRET: "test-secret",
    PUBLIC_BASE_URL: "https://example.test",
    FILES_KV: memoryKv(),
  };
}

function mockTelegram(calls: Sent[]): () => void {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = url.split("/").pop() || "";
    const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
    calls.push({ method, body });
    return new Response(JSON.stringify({ ok: true, result: {} }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
  };
}

function allCopy(calls: Sent[]): string {
  return calls
    .map((call) => String(call.body.text || call.body.caption || ""))
    .join("\n");
}

test("makeKey returns a Telegram-safe short key", () => {
  const key = makeKey();
  assert.match(key, /^[A-Za-z0-9_-]{10}$/);
  assert.notEqual(key, makeKey());
});

test("the largest photo is selected", () => {
  const file = extractFile({
    photo: [
      { file_id: "small", width: 90, height: 90 },
      { file_id: "large", width: 1280, height: 1280 },
      { file_id: "medium", width: 640, height: 640 },
    ],
  });
  assert.deepEqual(file, { fileId: "large", type: "photo" });
});

test("a file is stored, gets a button, and its deep link resolves", async () => {
  const calls: Sent[] = [];
  const restore = mockTelegram(calls);

  try {
    const env = testEnv();

    await handleUpdate(env, {
      update_id: 1,
      message: {
        chat: { id: 123 },
        document: { file_id: "FILE123" },
      },
    });

    const stored = calls.find((call) => call.method === "sendMessage");
    assert.ok(stored);
    const text = String(stored.body.text);
    assert.match(text, /<b>Saved\.<\/b>/);
    assert.match(text, /https:\/\/t\.me\/filestorebot_bot\?start=[A-Za-z0-9]{10}/);
    assert.match(text, /Anyone with the link/);
    const keyboard = stored.body.reply_markup as {
      inline_keyboard: Array<Array<{ text: string; url: string }>>;
    };
    assert.equal(keyboard.inline_keyboard[0]?.[0]?.text, "Open my file");
    assert.match(
      keyboard.inline_keyboard[0]?.[0]?.url || "",
      /^https:\/\/t\.me\/filestorebot_bot\?start=[A-Za-z0-9]{10}$/,
    );
    assert.equal(keyboard.inline_keyboard[0]?.[1]?.callback_data, "help");

    const key = text.match(/start=([A-Za-z0-9]{10})/)?.[1];
    assert.ok(key);

    calls.length = 0;
    await handleUpdate(env, {
      update_id: 2,
      message: { chat: { id: 123 }, text: `/start ${key}` },
    });

    assert.equal(calls[0]?.method, "sendDocument");
    assert.deepEqual(calls[0]?.body, {
      chat_id: "123",
      document: "FILE123",
      caption: "Here it is — from your locker.",
    });

    calls.length = 0;
    await handleUpdate(env, {
      update_id: 3,
      message: { chat: { id: 123 }, text: "/start missingkey" },
    });

    assert.equal(calls[0]?.method, "sendMessage");
    assert.match(String(calls[0]?.body.text), /doesn't match a saved file/);
  } finally {
    restore();
  }
});

test("the welcome sends a cover photo with useful buttons", async () => {
  const calls: Sent[] = [];
  const restore = mockTelegram(calls);

  try {
    await handleUpdate(testEnv(), {
      update_id: 4,
      message: { chat: { id: 456 }, text: "/start" },
    });

    assert.equal(calls[0]?.method, "sendPhoto");
    assert.match(String(calls[0]?.body.photo), /bot-cover\.png/);
    assert.match(String(calls[0]?.body.caption), /File Store/);
    const keyboard = calls[0]?.body.reply_markup as {
      inline_keyboard: Array<Array<{ text: string; url: string }>>;
    };
    assert.deepEqual(
      keyboard.inline_keyboard[0]?.map((button) => button.text),
      ["How it works", "Privacy"],
    );
    assert.equal(keyboard.inline_keyboard[0]?.[0]?.callback_data, "help");
    assert.equal(keyboard.inline_keyboard[0]?.[1]?.callback_data, "privacy");
    assert.doesNotMatch(allCopy(calls), /Cloudflare|\bKV\b|Pages Function/i);
  } finally {
    restore();
  }
});

test("a failed cover fetch falls back to a text welcome", async () => {
  const calls: Sent[] = [];
  const originalFetch = globalThis.fetch;
  let attempts = 0;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = url.split("/").pop() || "";
    attempts += 1;
    if (method === "sendPhoto") throw new Error("photo unavailable");
    const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
    calls.push({ method, body });
    return new Response(JSON.stringify({ ok: true, result: {} }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;

  try {
    await handleUpdate(testEnv(), {
      update_id: 5,
      message: { chat: { id: 789 }, text: "/start" },
    });

    assert.equal(attempts, 2);
    assert.equal(calls[0]?.method, "sendMessage");
    assert.match(String(calls[0]?.body.text), /File Store/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("callback buttons open help and privacy inside the chat", async () => {
  const calls: Sent[] = [];
  const restore = mockTelegram(calls);

  try {
    const env = testEnv();
    await handleUpdate(env, {
      update_id: 7,
      callback_query: {
        id: "callback-1",
        data: "help",
        message: { chat: { id: 123 } },
      },
    });

    assert.equal(calls[0]?.method, "answerCallbackQuery");
    assert.equal(calls[1]?.method, "sendMessage");
    assert.match(String(calls[1]?.body.text), /How to use File Store/);

    calls.length = 0;
    await handleUpdate(env, {
      update_id: 8,
      callback_query: {
        id: "callback-2",
        data: "privacy",
        message: { chat: { id: 123 } },
      },
    });

    assert.equal(calls[0]?.method, "answerCallbackQuery");
    assert.match(String(calls[1]?.body.text), /Privacy, plainly/);
  } finally {
    restore();
  }
});

test("privacy copy stays plain and never exposes infrastructure", async () => {
  const calls: Sent[] = [];
  const restore = mockTelegram(calls);

  try {
    await handleUpdate(testEnv(), {
      update_id: 6,
      message: { chat: { id: 123 }, text: "/privacy" },
    });

    assert.equal(calls[0]?.method, "sendMessage");
    assert.match(String(calls[0]?.body.text), /Privacy, plainly/);
    assert.match(String(calls[0]?.body.text), /treat it like a key/);
    assert.doesNotMatch(allCopy(calls), /Cloudflare|\bKV\b|Pages Function/i);
  } finally {
    restore();
  }
});
