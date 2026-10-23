# Security policy

## The short version

File Store Bot stores Telegram file pointers in Cloudflare KV. It does not store file bytes, file names, or chat history. The public page shows safe status fields only.

## Supported versions

The `main` branch is the supported version. Cloudflare Pages deployments are built from it.

## Reporting a vulnerability

Please **do not** open a public issue for a security problem.

Use GitHub's private vulnerability reporting:

1. Go to the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Include a description, reproduction steps, affected files or endpoints, and the impact you believe is possible.

You can also open the form directly at <https://github.com/lab1207/file-store-bot/security/advisories/new>.

Please redact tokens, cookies, file IDs, and personal data from logs or screenshots. A minimal reproduction with synthetic data is more useful than a live secret.

This is a small project maintained on a best-effort basis. I aim to acknowledge a report within seven days and will coordinate disclosure after a fix is available.

## Scope

- webhook secret enforcement and unauthorized update handling
- accidental exposure of `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, or a private deep link
- KV key or record handling
- output encoding and dependency/build issues with a security impact

## Out of scope

- Telegram platform behavior, file retention, or bot API availability
- the fact that anyone with a deep link can retrieve the file (that is the documented model)
- spam or storage abuse without a concrete exploit against this codebase
- reports that require a live token or a real private file to reproduce

## Safe testing

- Use a local or test deployment.
- Never test with another person's token, account, files, or private links.
- Do not run denial-of-service, spam, or resource-exhaustion tests against the live deployment.
- Stop testing if you encounter real personal data and report the exposure instead of collecting it.
