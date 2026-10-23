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

test("a file is stored and its deep link resolves", async () => {
  const calls: Sent[] = [];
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

  try {
    const env: Env = {
      TELEGRAM_BOT_TOKEN: "test-token",
      TELEGRAM_BOT_USERNAME: "filestorebot_bot",
      TELEGRAM_WEBHOOK_SECRET: "test-secret",
      FILES_KV: memoryKv(),
    };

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
    assert.match(
      text,
      /^STORED\.\n\nhttps:\/\/t\.me\/filestorebot_bot\?start=[A-Za-z0-9]{10}/,
    );
    assert.match(text, /Anyone with this link/);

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
    });

    calls.length = 0;
    await handleUpdate(env, {
      update_id: 3,
      message: { chat: { id: 123 }, text: "/start missingkey" },
    });

    assert.equal(calls[0]?.method, "sendMessage");
    assert.match(String(calls[0]?.body.text), /not in the store/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
