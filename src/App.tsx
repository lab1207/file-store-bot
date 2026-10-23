import { useEffect, useState } from "react";

type BotStatus = {
  botActive: boolean;
  botUsername: string | null;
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
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function offlineCopy(reason?: string): string {
  if (reason === "bot_unavailable") {
    return "The bot is not responding right now. You can still open it in Telegram and try again.";
  }
  return "The bot is taking a short break. The Telegram link still works.";
}

export default function App() {
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStatus = async () => {
    setChecking(true);
    setStatusError(false);
    try {
      const response = await fetch("/api/status", { cache: "no-store" });
      if (!response.ok) throw new Error("status unavailable");
      setStatus((await response.json()) as BotStatus);
    } catch {
      setStatus(null);
      setStatusError(true);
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
      ? "READY"
      : status
        ? "UNAVAILABLE"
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
        <p className="topbar-note">A quiet locker for Telegram files</p>
        <nav className="topbar-links" aria-label="Primary">
          <a href={botUrl} target="_blank" rel="noreferrer">
            Open bot ↗
          </a>
          <a href="#route">How it works</a>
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
              Telegram file locker
            </p>
            <h1 id="hero-title">
              Keep the file.
              <br />
              Keep the <em>link.</em>
            </h1>
            <p className="hero-lede">
              Send a document, video, photo, or audio file to the bot. It sends
              back a personal link you can open whenever you need the file
              again. No account, no public gallery, no setup.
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
              <span>No account</span>
              <span>No public gallery</span>
              <span>Open anytime</span>
            </div>
          </div>

          <aside className="status-slip" aria-labelledby="status-title">
            <div className="slip-head">
              <span id="status-title">Bot status</span>
              <span className={`signal signal-${statusClass}`} aria-hidden="true" />
            </div>
            <div className="slip-status">
              <span className="slip-kicker">Telegram bot</span>
              <strong className={`status-${statusClass}`}>{statusWord}</strong>
              <span className="slip-handle">@{username}</span>
            </div>
            <dl className="slip-grid">
              <div>
                <dt>Your files</dt>
                <dd>Open with your link</dd>
              </div>
              <div>
                <dt>Account</dt>
                <dd>Not needed</dd>
              </div>
              <div>
                <dt>Last checked</dt>
                <dd>{checked}</dd>
              </div>
            </dl>
            <div className="barcode" aria-hidden="true" />
            <div className="slip-foot">
              <span>
                {statusError
                  ? "Live status is unavailable. The bot link still works."
                  : status?.botActive
                    ? "The bot is ready in Telegram."
                    : "Waiting for the bot to answer."}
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
          </aside>
        </section>

        <div className="route-strip" aria-hidden="true">
          <div className="route-track">
            <span>DOCUMENTS</span>
            <span>VIDEO</span>
            <span>PHOTO</span>
            <span>AUDIO</span>
            <span>YOUR LINK</span>
            <span>OPEN LATER</span>
            <span>DOCUMENTS</span>
            <span>VIDEO</span>
            <span>PHOTO</span>
            <span>AUDIO</span>
            <span>YOUR LINK</span>
            <span>OPEN LATER</span>
          </div>
        </div>

        <section className="route" id="route" aria-labelledby="route-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">How it works</p>
              <h2 id="route-title">Send it once. Open it anytime.</h2>
            </div>
            <p className="section-lede">
              Three simple steps. The bot does the rest, and the link stays with
              you.
            </p>
          </div>
          <div className="route-grid">
            <article>
              <span className="route-number">01</span>
              <h3>Send a file</h3>
              <p>
                Open the bot and send a document, video, photo, or audio file.
                There is no form and no account to create.
              </p>
              <span className="route-command">/start → send a file</span>
            </article>
            <article>
              <span className="route-number">02</span>
              <h3>Keep the link</h3>
              <p>
                The bot replies with a personal link for that file. Save it
                somewhere you can find it later.
              </p>
              <span className="route-command">save your link</span>
            </article>
            <article>
              <span className="route-number">03</span>
              <h3>Open it later</h3>
              <p>
                Tap the link whenever you want the file again. The bot sends it
                back to you in the chat.
              </p>
              <span className="route-command">tap → file returns</span>
            </article>
          </div>
        </section>

        <section className="anatomy" aria-labelledby="anatomy-title">
          <div className="anatomy-copy">
            <p className="eyebrow">A link is a key</p>
            <h2 id="anatomy-title">Keep it close. Share it only when you mean to.</h2>
            <p>
              Your link opens one file. It is private by default, but it is not a
              password. Anyone who has the link can open the file, so treat it
              like a key to a locker.
            </p>
            <div className="caution">
              <span className="caution-mark" aria-hidden="true">
                !
              </span>
              <p>
                <strong>No public gallery.</strong> There is no list of files to
                browse. A file is only reachable through its link.
              </p>
            </div>
          </div>
          <div className="ticket">
            <div className="ticket-head">
              <span>Your link / example format</span>
              <span>001</span>
            </div>
            <div className="ticket-code">
              https://t.me/<wbr />
              {username}?start=<wbr />
              {EXAMPLE_KEY}
            </div>
            <div className="ticket-labels">
              <span>bot</span>
              <span>your key</span>
              <span>file link</span>
            </div>
            <div className="ticket-foot">
              <span>Example only. The bot makes a new key for every file.</span>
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
              <p className="eyebrow">What you can keep</p>
              <h2 id="types-title">The usual cargo.</h2>
            </div>
            <p className="section-lede">
              Four kinds of files. One simple habit: send it, save the link,
              come back later.
            </p>
          </div>
          <div className="type-grid">
            {(
              [
                {
                  type: "document",
                  name: "Documents",
                  copy: "PDFs, archives, text files, and anything else you send as a document.",
                },
                {
                  type: "video",
                  name: "Video",
                  copy: "Send a video once, then open the link whenever you need it again.",
                },
                {
                  type: "photo",
                  name: "Photos",
                  copy: "Keep the photo you sent and open it later from your link.",
                },
                {
                  type: "audio",
                  name: "Audio",
                  copy: "Music, voice notes, and audio files get the same simple link.",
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

        <section className="comfort" id="privacy" aria-labelledby="comfort-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Good to know</p>
              <h2 id="comfort-title">Simple by design.</h2>
            </div>
            <p className="section-lede">
              No account, no public list, and no extra app to install. Your
              files stay in the chat where you sent them.
            </p>
          </div>
          <div className="comfort-grid">
            <article>
              <span className="comfort-mark" aria-hidden="true">
                01
              </span>
              <h3>No account</h3>
              <p>Open the bot and send a file. That is the whole setup.</p>
            </article>
            <article>
              <span className="comfort-mark" aria-hidden="true">
                02
              </span>
              <h3>No public gallery</h3>
              <p>Your file is not listed anywhere. Only the link opens it.</p>
            </article>
            <article>
              <span className="comfort-mark" aria-hidden="true">
                03
              </span>
              <h3>Yours to keep</h3>
              <p>Save the link and come back whenever you need the file.</p>
            </article>
          </div>
          <div className="privacy-note">
            <span className="privacy-mark" aria-hidden="true">
              !
            </span>
            <p>
              <strong>Keep your link private.</strong> Anyone with the link can
              open the file. Share it only with people you trust.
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
