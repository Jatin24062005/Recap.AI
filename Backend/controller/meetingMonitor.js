import { setTimeout as delay } from "node:timers/promises";

const POLL_INTERVAL_MS = 2000;
const SAMPLE_TIMEOUT_MS = 5000;
const MISSING_CONTROLS_MS = 6000;
const RECONNECT_GRACE_MS = 20000;
const MAX_DURATION_MS = 3 * 60 * 60 * 1000;

// Runs in the Meet tab. Caption and chat text are deliberately outside the status selectors.
function inspectMeetingPage() {
  if (location.protocol === "chrome-error:" || /^\/rejected(?:\/|$)/.test(location.pathname)) return "failed";
  if (location.hostname !== "meet.google.com" || /^\/(?:landing)?\/?$/.test(location.pathname)) return "ended";

  const visible = (element) => element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility === "visible" && !element.closest('[aria-hidden="true"]');
  const normalize = (text) => (text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  const messages = Array.from(document.querySelectorAll('dialog, [role="dialog"], [role="alertdialog"], [role="alert"], h1, h2, [role="heading"]'))
    .filter(visible).map((element) => normalize(element.innerText));
  const ended = /\b(?:the (?:meeting )?host (?:has )?ended (?:the|this) (?:meeting|call)|(?:meeting|call) (?:(?:has (?:been )?|was )?ended|is over)|you(?:'ve| have)? (?:left|been removed from) (?:the |this )?(?:meeting|call)|you were removed from (?:the |this )?(?:meeting|call))\b/i;
  if (messages.some((text) => ended.test(text))) return "ended";

  const failed = /\b(?:could(?:n't| not) (?:connect to|join) (?:the |this )?(?:video )?(?:meeting|call)|(?:meeting|call) (?:failed|has expired)|you(?:'ve| have) been disconnected from (?:the |this )?(?:meeting|call)|we lost your connection to (?:the |this )?(?:meeting|call))\b/i;
  if (messages.some((text) => failed.test(text))) return "failed";
  if (!navigator.onLine || messages.some((text) => /\b(?:reconnecting|trying to reconnect|waiting for (?:a |your )?connection)\b/i.test(text))) return "reconnecting";

  const buttons = Array.from(document.querySelectorAll('button, [role="button"]')).filter(visible);
  const labels = buttons.map((button) => normalize(button.getAttribute("aria-label") || button.innerText));
  if (labels.some((label) => /^leave (call|meeting)\b/i.test(label))) return "active";
  if (labels.some((label) => /^rejoin(?: now| (?:the )?(?:meeting|call))?$/i.test(label))) return "ended";
  if (messages.some((text) => /\b(?:something went wrong|check your internet connection|unable to connect)\b/i.test(text))) return "failed";
  return "unknown";
}

export default class MeetingMonitor {
  constructor(page, browser) {
    this.page = page;
    this.browser = browser;
    this.abort = new AbortController();
  }

  async sample() {
    const timeout = new AbortController();
    try {
      return await Promise.race([
        this.page.evaluate(inspectMeetingPage).catch(() => "unknown"),
        delay(SAMPLE_TIMEOUT_MS, "unknown", { signal: AbortSignal.any([timeout.signal, this.abort.signal]) }),
      ]);
    } finally {
      timeout.abort();
    }
  }

  async waitForMeetingEnd() {
    const deadline = Date.now() + MAX_DURATION_MS;
    const { signal } = this.abort;
    const onClose = () => this.stop("browser_closed");
    const onCrash = () => this.stop("meeting_failed");
    this.page.on("close", onClose);
    this.page.on("error", onCrash);
    this.browser.on("disconnected", onClose);

    let missingSince;
    let reconnectingSince;
    try {
      if (this.page.isClosed()) onClose();
      while (!signal.aborted && Date.now() < deadline) {
        const status = await this.sample();
        if (signal.aborted) return signal.reason;
        if (status === "ended") return "meeting_ended";
        if (status === "failed") return "meeting_failed";

        if (status === "active") {
          missingSince = undefined;
          reconnectingSince = undefined;
        } else if (status === "reconnecting" || reconnectingSince !== undefined) {
          reconnectingSince ??= Date.now();
          if (Date.now() - reconnectingSince >= RECONNECT_GRACE_MS) return "meeting_failed";
        } else {
          missingSince ??= Date.now();
          if (Date.now() - missingSince >= MISSING_CONTROLS_MS) return "meeting_ended";
        }
        await delay(POLL_INTERVAL_MS, undefined, { signal });
      }
      return signal.aborted ? signal.reason : "time_limit";
    } catch (error) {
      if (signal.aborted) return signal.reason;
      throw error;
    } finally {
      this.page.off("close", onClose);
      this.page.off("error", onCrash);
      this.browser.off("disconnected", onClose);
    }
  }

  stop(reason = "manual") {
    this.abort.abort(reason);
  }
}
