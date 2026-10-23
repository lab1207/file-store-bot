import { useEffect, useState } from "react";

type BotStatus = {
  botActive: boolean;
  botUsername: string | null;
  storage: string;
  storageReady: boolean;
  webhookSecretConfigured: boolean;
  webhookPath: string;
  checkedAt: string;
  reason?: string;
};

const FALLBACK_USERNAME = "filestorebot_bot";
const EXAMPLE_KEY = "8f3k2p9q";

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 10h13M11 5l5 5-5 5" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <rect x="6" y="6" width="9" height="9" />
      <path d="M12 6V3H3v9h3" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path d="M14.2 7A5.5 5.5 0 1 0 15 10" />
      <path d="M14.5 3.5V7H11" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M9 5h15l7 7v23H9z" />
      <path d="M24 5v7h7M14 19h12M14 24h12M14 29h8" />
    </svg>
  );
}

function VideoIcon() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect x="6" y="10" width="22" height="20" />
      <path d="m28 16 6-3v14l-6-3M12 16l7 4-7 4z" />
    </svg>
  );
}

function PhotoIcon() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect x="6" y="7" width="28" height="26" />
      <circle cx="14.5" cy="15" r="2.5" />
      <path d="m8 29 9-9 7 6 4-4 5 7" />
    </svg>
  );
}

function AudioIcon() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M16 27V9l15-3v18" />
      <ellipse cx="12" cy="29" rx="5" ry="3.5" />
      <ellipse cx="27" cy="26" rx="5" ry="3.5" />
    </svg>
  );
}

function FileIcon({ type }: { type: "document" | "video" | "photo" | "audio" }) {
  if (type === "video") return <VideoIcon />;
  if (type === "photo") return <PhotoIcon />;
  if (type === "audio") return <AudioIcon />;
  return <DocumentIcon />;
}

function formatChecked(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "UTC",
  })} UTC`;
}

function offlineCopy(reason?: string): string {
  if (reason === "token_missing") {
    return "The Pages project does not have a Telegram token configured yet.";
  }
  if (reason === "bot_unavailable") {
    return "The status function could not reach Telegram. The bot may need attention.";
  }
  return "Live status is unavailable right now. The bot link still works.";
}

export default function App() {
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStatus = async () => {
    setChecking(true);
    setStatusError(null);
    try {
      const response = await fetch("/api/status", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Status endpoint returned ${response.status}.`);
      }
      setStatus((await response.json()) as BotStatus);
    } catch (caught) {
      setStatus(null);
      setStatusError(
        caught instanceof Error
          ? caught.message
          : "The status endpoint is unavailable.",
      );
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void loadStatus();
    const timer = window.setInterval(() => {
      void loadStatus();
    }, 60_000);
    return () => window.clearInterval(timer);
    // Status refreshes on mount and on the interval.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const username = status?.botUsername || FALLBACK_USERNAME;
  const botUrl = `https://t.me/${username}`;
  const statusWord = checking && !status
    ? "CHECKING"
    : status?.botActive
      ? "ONLINE"
      : status
        ? "OFFLINE"
        : "UNKNOWN";
  const statusClass = statusWord.toLowerCase();
  const checked = formatChecked(status?.checkedAt);

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(`${label} copied.`);
    } catch {
      setNotice("Clipboard access is unavailable here.");
    }
  };

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="wordmark" href="#top" aria-label="File Store Bot home">
          <span className="wordmark-mark" aria-hidden="true" />
          <span>FILE</span>
          <span className="wordmark-slash">/</span>
          <span>STORE</span>
        </a>
        <p className="topbar-note">Telegram file pointer / Cloudflare KV / deep links</p>
        <nav className="topbar-links" aria-label="Primary">
          <a href={botUrl} target="_blank" rel="noreferrer">
            Bot ↗
          </a>
          <a href="#route">Route</a>
          <a
            href="https://github.com/lab1207/file-store-bot"
            target="_blank"
            rel="noreferrer"
          >
            Source
          </a>
        </nav>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-rule" aria-hidden="true" />
              Telegram utility / live dispatch
            </p>
            <h1 id="hero-title">
              A locker
              <br />
              for every <em>file.</em>
            </h1>
            <p className="hero-lede">
              Send a document, video, photo, or audio file to Telegram. The bot
              stores a pointer in Cloudflare KV and hands back an unlisted deep
              link that asks it to send the file again.
            </p>
            <div className="hero-actions">
              <a
                className="button button-primary"
                href={botUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open @{username}
                <ArrowIcon />
              </a>
              <button
                className="button button-ghost"
                type="button"
                onClick={() => void copy(botUrl, "Bot link")}
              >
                <CopyIcon />
                Copy bot link
              </button>
            </div>
            <div className="hero-meta">
              <span>No account here</span>
              <span>No file bytes here</span>
              <span>KV holds the pointer</span>
            </div>
          </div>

          <aside className="status-slip" aria-labelledby="status-title">
            <div className="slip-head">
              <span id="status-title">Dispatch slip / live check</span>
              <span className={`signal signal-${statusClass}`} aria-hidden="true" />
            </div>
            <div className="slip-status">
              <span className="slip-kicker">Bot status</span>
              <strong className={`status-${statusClass}`}>{statusWord}</strong>
              <span className="slip-handle">@{username}</span>
            </div>
            <dl className="slip-grid">
              <div>
                <dt>Storage</dt>
                <dd>{status?.storage || "Cloudflare KV"}</dd>
              </div>
              <div>
                <dt>KV binding</dt>
                <dd>
                  {status ? (status.storageReady ? "Ready" : "Unbound") : "—"}
                </dd>
              </div>
              <div>
                <dt>Webhook secret</dt>
                <dd>
                  {status
                    ? status.webhookSecretConfigured
                      ? "Configured"
                      : "Not set"
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Last check</dt>
                <dd>{checked}</dd>
              </div>
            </dl>
            <div className="barcode" aria-hidden="true" />
            <div className="slip-foot">
              <span>
                {statusError
                  ? "Status endpoint unavailable"
                  : status?.botActive
                    ? "Telegram answered / Pages Function live"
                    : "Waiting for a healthy bot"}
              </span>
              <button
                type="button"
                onClick={() => void loadStatus()}
                disabled={checking}
                aria-label="Refresh bot status"
              >
                <RefreshIcon />
                {checking ? "Checking" : "Refresh"}
              </button>
            </div>
            {status && !status.botActive && (
              <p className="slip-alert">{offlineCopy(status.reason)}</p>
            )}
            {statusError && (
              <p className="slip-alert">
                {statusError} The fallback bot link is still available.
              </p>
            )}
          </aside>
        </section>

        <div className="route-strip" aria-hidden="true">
          <div className="route-track">
            <span>DOCUMENTS</span>
            <span>VIDEO</span>
            <span>PHOTO</span>
            <span>AUDIO</span>
            <span>DEEP LINKS</span>
            <span>KV POINTERS</span>
            <span>DOCUMENTS</span>
            <span>VIDEO</span>
            <span>PHOTO</span>
            <span>AUDIO</span>
            <span>DEEP LINKS</span>
            <span>KV POINTERS</span>
          </div>
        </div>

        <section className="route" id="route" aria-labelledby="route-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">The route</p>
              <h2 id="route-title">One file. One pointer. One door.</h2>
            </div>
            <p className="section-lede">
              The web page is the dispatch desk. Telegram does the file work.
              Cloudflare keeps the key that makes the door open again.
            </p>
          </div>
          <div className="route-grid">
            <article>
              <span className="route-number">01</span>
              <h3>Send a file</h3>
              <p>
                Open the bot and send a document, video, photo, or audio file.
                No web upload, no account, no extra form.
              </p>
              <span className="route-command">/start → send</span>
            </article>
            <article>
              <span className="route-number">02</span>
              <h3>Keep the pointer</h3>
              <p>
                The Pages Function receives the Telegram update, makes a short
                key, and writes the file ID to Cloudflare KV.
              </p>
              <span className="route-command">file_id + type + time</span>
            </article>
            <article>
              <span className="route-number">03</span>
              <h3>Retrieve the file</h3>
              <p>
                The bot replies with a deep link. Opening it sends the stored
                file back through Telegram, using the pointer that was kept.
              </p>
              <span className="route-command">t.me/…?start=key</span>
            </article>
          </div>
        </section>

        <section className="anatomy" aria-labelledby="anatomy-title">
          <div className="anatomy-copy">
            <p className="eyebrow">Link anatomy</p>
            <h2 id="anatomy-title">A link is a key, not a copy.</h2>
            <p>
              The deep link carries a short key. The key maps to one KV record,
              and that record points back to the file in Telegram. No file bytes
              pass through this page.
            </p>
            <div className="caution">
              <span className="caution-mark" aria-hidden="true">
                !
              </span>
              <p>
                <strong>Unlisted, not secret.</strong> Anyone with a deep link
                can ask the bot to send the file. Treat a link like a door key,
                not a private vault.
              </p>
            </div>
          </div>
          <div className="ticket">
            <div className="ticket-head">
              <span>Deep link / example format</span>
              <span>001</span>
            </div>
            <div className="ticket-code">
              https://t.me/<wbr />
              {username}?start=<wbr />
              {EXAMPLE_KEY}
            </div>
            <div className="ticket-labels">
              <span>bot</span>
              <span>start payload</span>
              <span>short key</span>
            </div>
            <div className="ticket-foot">
              <span>Example only. The bot generates a real key for each file.</span>
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  void copy(
                    `https://t.me/${username}?start=${EXAMPLE_KEY}`,
                    "Example link",
                  )
                }
              >
                Copy example
              </button>
            </div>
          </div>
        </section>

        <section className="types" aria-labelledby="types-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">What goes in</p>
              <h2 id="types-title">The usual cargo.</h2>
            </div>
            <p className="section-lede">
              Four Telegram media types, one small record. The bot keeps the
              pointer, not the payload.
            </p>
          </div>
          <div className="type-grid">
            {(
              [
                {
                  type: "document",
                  name: "Documents",
                  copy: "PDFs, archives, text files, and whatever else Telegram accepts as a document.",
                },
                {
                  type: "video",
                  name: "Video",
                  copy: "A video file sent to the bot becomes a replayable deep link.",
                },
                {
                  type: "photo",
                  name: "Photos",
                  copy: "The largest size Telegram provides is the one the bot keeps.",
                },
                {
                  type: "audio",
                  name: "Audio",
                  copy: "Music and audio files get the same pointer-and-key treatment.",
                },
              ] as const
            ).map((item, index) => (
              <article className="type-card" key={item.type}>
                <div className="type-top">
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <FileIcon type={item.type} />
                </div>
                <h3>{item.name}</h3>
                <p>{item.copy}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="under-the-hood" id="under-the-hood" aria-labelledby="hood-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Under the hood</p>
              <h2 id="hood-title">No file bytes on this page.</h2>
            </div>
            <p className="section-lede">
              Three moving parts, one narrow job. The web page only reports
              status; the work happens between Telegram and a Pages Function.
            </p>
          </div>
          <div className="flow">
            <article className="flow-node">
              <span className="flow-kicker">01 / Telegram</span>
              <h3>The file stays put.</h3>
              <p>
                Telegram already holds the bytes. The bot receives a file ID
                that it can use to send the same file again.
              </p>
            </article>
            <span className="flow-arrow" aria-hidden="true">
              →
            </span>
            <article className="flow-node">
              <span className="flow-kicker">02 / Pages Function</span>
              <h3>The pointer is made.</h3>
              <p>
                The webhook verifies its secret, generates a short key, and
                writes the pointer. /start reads it back.
              </p>
            </article>
            <span className="flow-arrow" aria-hidden="true">
              →
            </span>
            <article className="flow-node">
              <span className="flow-kicker">03 / Cloudflare KV</span>
              <h3>The key lives here.</h3>
              <p>
                One record holds the file ID, type, and creation time. No bytes,
                no names, no chat history.
              </p>
            </article>
          </div>
          <div className="hood-note">
            <span className="hood-mark" aria-hidden="true">
              KV
            </span>
            <p>
              The page reads a live status endpoint, not a file list. There is
              no public inventory of stored links. To see a file, you need its
              deep link.
            </p>
          </div>
        </section>

        <section className="outro" aria-labelledby="outro-title">
          <div>
            <p className="eyebrow">The door</p>
            <h2 id="outro-title">Open the locker.</h2>
            <p>
              Start a chat with @{username}, send a file, and keep the link it
              sends back. No account to create here.
            </p>
          </div>
          <a
            className="button button-primary"
            href={botUrl}
            target="_blank"
            rel="noreferrer"
          >
            Open in Telegram
            <ArrowIcon />
          </a>
        </section>
      </main>

      {notice && (
        <div className="notice" role="status" aria-live="polite">
          {notice}
        </div>
      )}

      <footer className="footer">
        <div className="footer-mark">
          <span className="wordmark-mark" aria-hidden="true" />
          FILE / STORE
        </div>
        <p>
          A small tool by{" "}
          <a href="https://github.com/lab1207" target="_blank" rel="noreferrer">
            lab1207
          </a>
          . Source under GPL-3.0. Not affiliated with Telegram.
        </p>
        <a
          className="footer-link"
          href="https://github.com/lab1207/file-store-bot"
          target="_blank"
          rel="noreferrer"
        >
          View source ↗
        </a>
      </footer>
    </div>
  );
}
