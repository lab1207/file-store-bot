<div align="center">
  <img src="https://file-store-bot-ez4.pages.dev/readme/icon.png" width="68" height="68" alt="File Store Bot mark" />
  <h1>File Store Bot</h1>
  <p><em>A locker for every file.</em></p>
  <p><strong>Send a document, video, photo, or audio file to Telegram. Get an unlisted link that asks the bot to send it again.</strong><br />
  The file stays in Telegram. No web upload, no account on this site, no public file list.</p>

  <p>
    <a href="https://file-store-bot-ez4.pages.dev/"><img src="https://img.shields.io/badge/live-file--store--bot--ez4.pages.dev-d4511f?style=flat-square" alt="Live site" /></a>
    <a href="https://t.me/filestorebot_bot"><img src="https://img.shields.io/badge/telegram-%40filestorebot__bot-229ed9?style=flat-square" alt="Telegram bot" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-d4511f?style=flat-square" alt="GPL-3.0-or-later license" /></a>
  </p>

  <p><sub>A small, quiet locker for files you want to keep close.</sub></p>
</div>

<br />

<img src="https://file-store-bot-ez4.pages.dev/readme/preview-desktop.webp" alt="File Store Bot desktop landing page with live bot status" />

<p align="center">
  <img src="https://file-store-bot-ez4.pages.dev/readme/preview-mobile.webp" width="310" alt="File Store Bot mobile landing page" />
</p>

<p align="center"><sub>The live landing page. Its status card is reading the deployed bot, not a fixture.</sub></p>

<p align="center">
  <img src="https://file-store-bot-ez4.pages.dev/bot-cover.png" width="720" alt="File Store Bot welcome card inside Telegram" />
</p>

<p align="center"><sub>The welcome card in Telegram: one clear action, two quiet buttons, and no setup language.</sub></p>

## The idea

Telegram is already a good filing cabinet for the files you send yourself. The awkward part is getting one back without scrolling through an old conversation.

File Store Bot turns a Telegram message into a private link. Send a file, receive a link, open it later, and the bot sends the same file again. The site is a small status page, not a second file host.

## What it does

- **Store a file:** send a document, video, photo, audio file, or animation to the bot.
- **Get a link:** the bot replies with `https://t.me/filestorebot_bot?start=<short-key>` and an **Open my file** button.
- **Retrieve it:** opening the link starts the bot with that key, and the bot sends the file back.
- **Commands:** `/start` shows the welcome card, `/help` explains the three steps, and `/privacy` gives the short privacy note. The command menu exposes them all.
- **In-chat buttons:** **How it works** and **Privacy** open inside the chat, so the useful information is one tap away without leaving Telegram.
- **Status page:** reports whether the bot answered Telegram, whether its storage is ready, and when the check ran.
- **No public inventory:** the site does not list files or keys. A file is only reachable through its link.

Supported Telegram message types: `document`, `video`, `photo` (largest size), `audio`, and `animation`.

### Inside Telegram

The first screen is intentionally short: what the bot does, how to start, and two buttons. After a file is saved, the reply keeps the link visible and adds an **Open my file** button so the user does not have to copy a URL.

## Use the live bot

Open **[@filestorebot_bot](https://t.me/filestorebot_bot)** in Telegram, send a file, and keep the link it returns.

The site at [file-store-bot-ez4.pages.dev](https://file-store-bot-ez4.pages.dev/) shows the current bot status. It does not ask for a Telegram login and cannot upload files by itself.

## Architecture

```text
Telegram user
   │  file / /start <key>
   ▼
Telegram Bot API
   │  HTTPS POST + X-Telegram-Bot-Api-Secret-Token
   ▼
Cloudflare Pages Function  /api/telegram
   │  write pointer or read pointer
   ▼
Cloudflare KV  file:<key> → { fileId, type, createdAt }
```

- `functions/_lib.ts` contains the Telegram API calls, pointer records, key generation, welcome card, inline buttons, commands, and update handling.
- `functions/api/telegram.ts` verifies the webhook secret, parses the update, and always acknowledges handled updates.
- `functions/api/status.ts` calls `getMe`, reports safe status fields, and never returns the token or webhook secret.
- `src/App.tsx` is the landing page and live status slip.
- `public/bot-cover.png` is the welcome image shown inside Telegram.
- `scripts/set-webhook.mjs` registers the webhook and sets the bot commands, short description, description, and menu button.
- `tests/bot.test.ts` exercises key creation, photo selection, welcome/photo fallback, inline buttons, privacy copy, storage, and deep-link retrieval with a mocked Telegram API.

## Deploy your own

### 1. Install and build

```bash
npm install
npm run build
npm run test:bot
```

### 2. Create the Pages project and KV namespace

```bash
npx wrangler pages project create file-store-bot --production-branch main
npx wrangler kv namespace create FILES_KV
```

Put the returned namespace ID in `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "FILES_KV"
id = "your-namespace-id"
```

Set `TELEGRAM_BOT_USERNAME` in the same file to the bot's username without the `@`.

### 3. Add the two secrets

```bash
npx wrangler pages secret put TELEGRAM_BOT_TOKEN --project-name file-store-bot
npx wrangler pages secret put TELEGRAM_WEBHOOK_SECRET --project-name file-store-bot
```

Use a long random value for the webhook secret. The Function fails closed if either secret is missing: it returns `503` rather than accepting unauthenticated updates.

### 4. Deploy

```bash
npx wrangler pages deploy dist --project-name file-store-bot
```

The KV binding and the `TELEGRAM_BOT_USERNAME` / `PUBLIC_BASE_URL` variables come from `wrangler.toml`; the token and webhook secret come from Pages secrets. `PUBLIC_BASE_URL` is the public origin used for the welcome cover image.

### 5. Register the webhook

```bash
export TELEGRAM_BOT_TOKEN="..."
export TELEGRAM_WEBHOOK_SECRET="..."
export WEBHOOK_URL="https://file-store-bot-ez4.pages.dev/api/telegram"
npm run webhook:set
```

The script sets `allowed_updates` to `["message", "callback_query"]` and passes the same secret to Telegram. It also sets the `/start`, `/help`, and `/privacy` command menu, the bot's short description, and the menu button. Check the result with Telegram's `getWebhookInfo`; it should show the deployed URL, zero pending updates, and no last error.

### Local development

```bash
cp .dev.vars.example .dev.vars
# fill in local-only values
npm run build
npx wrangler pages dev dist
```

`.dev.vars` is ignored by git. Never use production secrets in a committed file.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/telegram` | Telegram webhook. Requires `X-Telegram-Bot-Api-Secret-Token`. |
| `GET` | `/api/telegram` | Explains that the endpoint is POST-only. |
| `GET` | `/api/status` | Safe live status: bot username, KV binding, secret configured, checked time. |

Example status response:

```json
{
  "botActive": true,
  "botUsername": "filestorebot_bot",
  "storage": "Cloudflare KV",
  "storageReady": true,
  "webhookSecretConfigured": true,
  "webhookPath": "/api/telegram",
  "checkedAt": "2026-10-22T13:00:34.875Z"
}
```

## Security model

- **Telegram token** is a Pages secret. It is never sent to the browser, written to KV, or returned by the status endpoint.
- **Webhook secret** is compared against Telegram's `X-Telegram-Bot-Api-Secret-Token` header. Missing or wrong values receive `401`; a missing configuration receives `503`.
- **Pointer only:** KV stores `fileId`, `type`, and `createdAt`. The file bytes, file name, and chat history are not stored by this app.
- **Unlisted, not secret:** anyone who has a deep link can ask the bot to send the file. Treat a link like a key, not a private vault.
- **No public gallery:** there is no endpoint that lists stored keys.
- **Public bot surface:** any Telegram user who finds the bot can store files. There is no account allowlist or per-user quota. If you operate a public deployment, add abuse controls before opening it widely.
- **Token rotation:** changing the bot token changes the bot identity. Existing Telegram `file_id` values are tied to that bot; plan for old links to stop resolving if you move the store to a different bot.

Do not open a public issue with a live token, webhook secret, or private file link. Use GitHub's private vulnerability reporting path in [SECURITY.md](SECURITY.md).

## Limits

- The app stores pointers indefinitely; there is no expiry or delete command yet.
- Telegram file IDs are not portable between bots.
- The bot cannot retrieve a file if Telegram rejects the stored ID or the bot loses access to it.
- The status endpoint only confirms that Telegram answered `getMe`; it is not a full end-to-end file test.
- The webhook is designed for `message` and `callback_query` updates. Other update types are ignored.
- Cloudflare KV and Pages are subject to their own quotas, limits, and availability.

## Tech

- React 19 + Vite 7
- TypeScript
- Cloudflare Pages Functions
- Cloudflare KV
- Telegram Bot API (direct `fetch`, no bot framework)
- Node's built-in test runner for the bot logic

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before opening a pull request.

```bash
npm ci
npm run build
npm run test:bot
```

Never commit `.dev.vars`, a bot token, a webhook secret, or a real deep link.

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
