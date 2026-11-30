import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { errorResponse, NativeResponse, type RequestVia } from "./http.js";
import gateHtml from "../../pages/pin/gate.html" with { type: "text" };
import lockedHtml from "../../pages/pin/locked.html" with { type: "text" };
import { type Locale, matchLocale, messages } from "../../i18n/index.js";

const SESSION_COOKIE = "konte_review_session";
// On https the browser refuses a `__Host-` cookie set by any other host — a sibling quick tunnel
// included — or set without Secure and Path=/. Plain http cannot carry the prefix.
const SECURE_SESSION_COOKIE = `__Host-${SESSION_COOKIE}`;
/** Where the gate page posts. Under `/api/` so it is never mistaken for a page route. */
export const PIN_SUBMIT_PATH = "/api/pin";

// Four digits is 10,000 combinations, brute-forceable in seconds without this cap.
const MAX_ATTEMPTS = 5;
// Guesses this session, never cleared: knowing the PIN buys no fresh budget. Nobody who mistyped
// their PIN submits forty-five more after being told to restart. Past this the session ends, and
// the one restarted in its place is reached under a new host name and a new PIN.
const MAX_GUESSES = 50;
// A PIN and a path. Anything larger is not a form this page sent.
const MAX_SUBMIT_BYTES = 4096;

export interface PinGate {
  /** Printed by the CLI, never persisted: konte.config.json is not gitignored. */
  readonly pin: string;
  /**
   * The response to send in place of handling this request, or null to let it through. Loopback is
   * let through unconditionally — the CLI opens the browser at 127.0.0.1 and the local agent's
   * fetches arrive there too.
   */
  guard(req: Request, url: URL, via: RequestVia): Promise<Response | null>;
}

export function createPinGate(
  opts: { onLockout?: () => void; onAttack?: () => void } = {},
): PinGate {
  const pin = String(randomInt(0, 10_000)).padStart(4, "0");
  const token = newSessionToken();
  let attempts = 0;
  let locked = false;
  let reported = false;

  // Called with no `await` between it and the check that admitted the guess, which is what makes
  // the count exact.
  function recordGuess(): void {
    attempts++;
    if (!locked && attempts >= MAX_ATTEMPTS) {
      locked = true;
      opts.onLockout?.();
    }
    if (!reported && attempts >= MAX_GUESSES) {
      reported = true;
      opts.onAttack?.();
    }
  }

  function authenticated(req: Request): boolean {
    const header = req.headers.get("cookie");
    return [SECURE_SESSION_COOKIE, SESSION_COOKIE].some((name) => {
      const cookie = readCookie(header, name);
      return cookie !== null && constantTimeEquals(cookie, token);
    });
  }

  function refused(req: Request, status: number): Response {
    recordGuess();
    const locale = requestLocale(req);
    return locked
      ? lockedPage(locale)
      : gatePage(locale, { next: "/", error: messages(locale).pin.notThisForm }, status);
  }

  // Every exit from here counts once: an uncounted knock is one the teardown never sees.
  async function handleSubmit(req: Request): Promise<Response> {
    if (!(req.headers.get("content-type") ?? "").startsWith("application/x-www-form-urlencoded")) {
      return refused(req, 415);
    }
    const body = await readCapped(req, MAX_SUBMIT_BYTES);
    if (body === null) return refused(req, 413);
    const form = new URLSearchParams(body);
    // Re-checked after the body read: `guard` tested `locked` before awaiting, so a batch of
    // submissions fired at once are all already past that test and would each get a guess.
    const locale = requestLocale(req);
    if (locked) {
      recordGuess();
      return lockedPage(locale);
    }
    const next = safeNext(String(form.get("next") ?? "/"));
    if (!constantTimeEquals(String(form.get("pin") ?? ""), pin)) {
      recordGuess();
      if (locked) return lockedPage(locale);
      return gatePage(
        locale,
        { next, error: messages(locale).pin.wrongPin(MAX_ATTEMPTS - attempts) },
        401,
      );
    }
    return new NativeResponse(null, {
      status: 303,
      headers: {
        Location: next,
        "Cache-Control": "no-store",
        // Lax, not Strict: the link is opened from a chat app, and Strict drops the cookie on that
        // first cross-site navigation, which would ask for the PIN again on every arrival.
        // Secure follows the scheme the browser says it is on — a proxy may terminate TLS or not,
        // and a Secure cookie on plain http is one the browser silently discards.
        "Set-Cookie": isHttpsOrigin(req)
          ? `${SECURE_SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Secure`
          : `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/`,
      },
    });
  }

  return {
    pin,
    async guard(req, url, via) {
      if (via === "loopback") return null;
      if (locked) {
        if (url.pathname === PIN_SUBMIT_PATH && req.method === "POST") recordGuess();
        return lockedPage(requestLocale(req));
      }
      if (authenticated(req)) return null;
      if (url.pathname === PIN_SUBMIT_PATH && req.method === "POST") return handleSubmit(req);
      // An unauthenticated fetch is the page's own JS on a session that has gone away: it needs a
      // status it can branch on, not a login page.
      if (url.pathname.startsWith("/api/") || url.pathname === "/ws") {
        return errorResponse("PIN required", "PIN_REQUIRED", 401);
      }
      return gatePage(requestLocale(req), { next: safeNext(url.pathname + url.search) }, 200);
    },
  };
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

function isHttpsOrigin(req: Request): boolean {
  return (req.headers.get("origin") ?? "").startsWith("https:");
}

/**
 * A redirect target confined to this server: a bare path, never `//host` — which a browser reads as
 * protocol-relative and follows off-site. A backslash is a `/` to a URL parser, so `/\evil.example`
 * leaves by the same door.
 */
function safeNext(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  return value;
}

/**
 * The body, or null if it runs past `cap` or cannot be read. Counted in bytes actually taken rather
 * than bytes declared: `Content-Length` is the sender's claim, and a chunked body makes none.
 */
async function readCapped(req: Request, cap: number): Promise<string | null> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > cap) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  return Buffer.concat(chunks).toString("utf8");
}

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}

export function constantTimeEquals(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  // timingSafeEqual throws on a length mismatch; only the length leaks, which is not the secret.
  return left.length === right.length && timingSafeEqual(left, right);
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );
}

// The viewer's first language: the page is served before any script that could ask the browser.
function requestLocale(req: Request): Locale {
  return matchLocale(req.headers.get("accept-language")?.split(",")[0]?.trim());
}

// `markup` slots are konte's own HTML and go in as written; every other slot is escaped.
function html(
  source: string,
  status: number,
  slots: Record<string, string>,
  markup: Record<string, string> = {},
): Response {
  const body = source.replace(
    /\{\{(\w+)\}\}/g,
    (_, name: string) => markup[name] ?? escapeHtml(slots[name] ?? ""),
  );
  return new NativeResponse(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function gatePage(
  locale: Locale,
  opts: { next: string; error?: string },
  status: number,
): Response {
  const m = messages(locale).pin;
  return html(gateHtml, status, {
    lang: locale,
    title: m.title,
    prompt: m.prompt,
    open: m.open,
    action: PIN_SUBMIT_PATH,
    next: opts.next,
    error: opts.error ?? "",
  });
}

function lockedPage(locale: Locale): Response {
  const m = messages(locale).pin;
  const body = m
    .lockedBody({ code: "konte preview" })
    .map((part) =>
      typeof part === "string" ? escapeHtml(part) : `<code>${escapeHtml(part.code)}</code>`,
    )
    .join("");
  return html(
    lockedHtml,
    403,
    { lang: locale, title: m.title, lockedTitle: m.lockedTitle },
    {
      lockedBody: body,
    },
  );
}
