/**
 * MeetingMonitor
 *
 * Watches for meeting-end signals so the bot knows when to stop recording.
 * Three detection strategies (in order of reliability):
 *   1. URL change — Meet redirects to /rejected or back to meet.google.com root
 *   2. "You've been removed" / "Call ended" overlay in the DOM
 *   3. Participant count drops to 1 (only the bot remains)
 */

import { until, By }  from "selenium-webdriver"

const POLL_INTERVAL_MS = 5000;   // Check every 5 seconds
const MAX_WAIT_MS = 3 * 60 * 60 * 1000; // 3 hour hard cap

class MeetingMonitor {
  constructor(driver) {
    this.driver = driver;
    this._stopped = false;
  }

  /**
   * Returns a Promise that resolves with a reason string when the meeting ends.
   * Reject path is a timeout / unexpected error.
   */
  waitForMeetingEnd() {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();

      const poll = async () => {
        if (this._stopped) return resolve("manual_stop");

        // Hard timeout guard
        if (Date.now() - startTime > MAX_WAIT_MS) {
          return resolve("max_duration_reached");
        }

        try {
          const reason = await this._checkEndConditions();
          if (reason) {
            console.log(`[Monitor] Meeting ended — reason: ${reason}`);
            return resolve(reason);
          }
        } catch (err) {
          // Driver may throw if page is already gone
          if (err.name === "NoSuchWindowError" || err.name === "WebDriverError") {
            return resolve("browser_closed");
          }
          console.warn("[Monitor] Poll error (non-fatal):", err.message);
        }

        setTimeout(poll, POLL_INTERVAL_MS);
      };

      poll();
    });
  }

  async _checkEndConditions() {
    // ── Strategy 1: URL change ─────────────────────────────────────────
    const url = await this.driver.getCurrentUrl();
    if (
      !url.includes("meet.google.com") ||
      url.includes("/rejected") ||
      url === "https://meet.google.com/" ||
      url === "https://meet.google.com"
    ) {
      return `url_redirect (${url})`;
    }

    // ── Strategy 2: "Call ended" or "removed" overlay ─────────────────
    const endOverlaySelectors = [
      '[data-call-ended="true"]',
      '[jsname="r4nke"]',         // Google Meet's internal "call ended" wrapper
    ];
    for (const sel of endOverlaySelectors) {
      const elements = await this.driver.findElements(By.css(sel));
      if (elements.length > 0) return `end_overlay_detected (${sel})`;
    }

    // Check for "You've been removed" text
    try {
      const bodyText = await this.driver.executeScript(
        "return document.body.innerText"
      );
      if (
        bodyText.includes("You've been removed") ||
        bodyText.includes("You left the call") ||
        bodyText.includes("The call has ended")
      ) {
        return "end_text_detected";
      }
    } catch (_) { /* ignore */ }

    // ── Strategy 3: Participant count ──────────────────────────────────
    // Meet shows participant count in an element with aria-label like "3 participants"
    try {
      const participantEls = await this.driver.findElements(
        By.css('[aria-label*="participant"]')
      );
      for (const el of participantEls) {
        const label = await el.getAttribute("aria-label");
        const match = label.match(/^(\d+)\s+participant/i);
        if (match) {
          const count = parseInt(match[1], 10);
          console.log(`[Monitor] Participant count: ${count}`);
          if (count <= 1) return "only_bot_remains";
        }
      }
    } catch (_) { /* participants element may not exist mid-meeting */ }

    return null; // Meeting still active
  }

  stop() {
    this._stopped = true;
  }
}

export default MeetingMonitor; //default