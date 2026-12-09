import { randomUUID } from "node:crypto";
import path from "node:path";
import puppeteer from "puppeteer";
import Recorder from "./Recoder.js";
import MeetingMonitor from "./meetingMonitor.js";
import { Recording } from "../models/recording.model.js";
import { queueRecording } from "../services/recordingStorage.js";

const MEET_HOST = "meet.google.com";
const SIGN_IN_REQUIRED = "The bot needs Google sign-in. Open the Docker sign-in session and sign in with the bot account.";
let activeMeeting = null;

export class MeetingBotError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function parseMeetUrl(input) {
  const url = typeof input === "string" ? URL.parse(input.trim()) : null;
  if (url?.origin !== `https://${MEET_HOST}` || url.username || url.password ||
      !/^\/(?:[a-z]{3}-[a-z]{4}-[a-z]{3}|lookup\/[a-z0-9-]+)\/?$/i.test(url.pathname)) {
    throw new MeetingBotError(400, "INVALID_MEET_URL", "Enter a valid Google Meet meeting link.");
  }
  return url.href;
}

// Runs in Chrome. Return the visible Join button or a terminal state.
function getMeetState(waitingForAdmission) {
  if (location.hostname === "accounts.google.com") return "sign_in_required";
  if (location.hostname !== "meet.google.com") return "unavailable";

  const visible = (element) => element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility === "visible";
  const buttons = Array.from(document.querySelectorAll("button, [role='button']")).filter(visible);
  const label = (button) => (button.getAttribute("aria-label") || button.textContent || "").trim();
  if (buttons.some((button) => /^leave (call|meeting)\b/i.test(label(button)))) return "admitted";

  const guestName = document.querySelector('input[aria-label="Your name"], input[placeholder="Your name"]');
  const body = document.body?.innerText ?? "";
  if ((guestName && visible(guestName)) || /sign in to (?:join|ask to join)/i.test(body)) return "sign_in_required";
  if (/you (?:can['’]t|aren['’]t allowed to) join this (?:video call|meeting)|denied (?:access|your request)|request to join was denied|meeting code (?:isn['’]t|is not) valid/i.test(body)) {
    return "unavailable";
  }
  if (waitingForAdmission) return false;

  const enabled = buttons.filter((button) => !button.matches('[disabled], [aria-disabled="true"]'));
  const skipDevices = enabled.find((button) => /^continue without (microphone and camera|audio and video)$/i.test(label(button)));
  if (skipDevices) {
    skipDevices.click();
    return false;
  }
  return enabled.find((button) => /^(join( now| meeting)?|ask to join)$/i.test(label(button))) ?? false;
}

async function waitForMeetState(page, waitingForAdmission, timeout) {
  let result;
  try {
    result = await page.waitForFunction(getMeetState, { timeout, polling: 500 }, waitingForAdmission);
    const button = result.asElement();
    if (button) {
      await button.click();
      return "requested";
    }
    return await result.jsonValue();
  } catch (error) {
    if (error.name !== "TimeoutError") throw error;
    const message = waitingForAdmission ? "The bot was not admitted before the timeout." : "Google Meet did not show a Join button.";
    throw new MeetingBotError(504, "MEET_JOIN_TIMEOUT", message);
  } finally {
    await result?.dispose();
  }
}

function checkMeetState(state) {
  if (state === "sign_in_required") {
    throw new MeetingBotError(503, "GOOGLE_SIGN_IN_REQUIRED", SIGN_IN_REQUIRED);
  }
  if (state === "unavailable") {
    throw new MeetingBotError(422, "MEET_UNAVAILABLE", "Google Meet could not admit the bot. Check the meeting link and access settings.");
  }
}

async function joinMeeting(page, url) {
  await page.setExtraHTTPHeaders({ "Accept-Language": "en-US,en;q=0.9" });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  const state = await waitForMeetState(page, false, 30000);
  checkMeetState(state);
  if (state === "requested") {
    const timeout = Number(process.env.ADMIT_TIMEOUT_MS || 120000);
    checkMeetState(await waitForMeetState(page, true, timeout > 0 && Number.isFinite(timeout) ? timeout : 120000));
  }
}

async function finishMeeting(meeting, monitor, recorder, browser) {
  let recordingPath;
  let stopReason;
  try {
    stopReason = await Promise.race([
      monitor.waitForMeetingEnd(),
      recorder.finished.then(() => "capture_ended"),
    ]);
  } finally {
    monitor.stop();
    try {
      recordingPath = await recorder.stop();
    } finally {
      await browser.close().catch((error) => {
        console.error(`[Meeting ${meeting.id}] Chrome close failed:`, error.message);
      }).finally(() => {
        if (activeMeeting === meeting) activeMeeting = null;
      });
    }
  }

  return { recordingPath, stopReason };
}

const RecapAI = async (meetUrl, userId) => {
  const url = parseMeetUrl(meetUrl);
  if (activeMeeting) {
    throw new MeetingBotError(409, "BOT_BUSY", "The bot is already joining or recording a meeting.");
  }

  const meeting = { id: randomUUID(), userId };
  activeMeeting = meeting;
  let browser;
  let record;

  try {
    meeting.launch = puppeteer.launch({
      headless: false,
      executablePath: process.env.CHROME_PATH || undefined,
      userDataDir: process.env.CHROME_PROFILE_PATH || path.resolve("chrome-profile"),
      pipe: true,
      handleSIGINT: false,
      handleSIGTERM: false,
      timeout: 60000,
      protocolTimeout: 30000,
      args: [
        "--no-sandbox",
        "--password-store=basic",
        "--window-size=1920,1080",
        "--start-maximized",
        "--autoplay-policy=no-user-gesture-required",
      ],
      defaultViewport: null,
    });
    browser = await meeting.launch;
    const page = (await browser.pages())[0] ?? await browser.newPage();
    // The bot only receives media. Prevent Chrome from prompting for input devices.
    await browser.defaultBrowserContext().overridePermissions(`https://${MEET_HOST}`, []);
    await joinMeeting(page, url);

    record = await Recording.create({
      captureId: meeting.id,
      title: `Google Meet · ${new URL(url).pathname.split("/").filter(Boolean).at(-1)}`,
      meetUrl: url,
      status: "recording",
      user: userId,
    });
    const recorder = new Recorder(meeting.id);
    meeting.startRecording = recorder.start();
    await meeting.startRecording;
    const monitor = new MeetingMonitor(page, browser);
    meeting.stop = (reason) => monitor.stop(reason);
    meeting.finished = finishMeeting(meeting, monitor, recorder, browser).then(async ({ recordingPath, stopReason }) => {
      await record.updateOne({ status: "uploading", stopReason });
      console.log(`[Meeting ${meeting.id}] Recording stopped (${stopReason}) and queued for Cloudinary.`);
      void queueRecording(record);
      return recordingPath;
    }, async (error) => {
      await record.updateOne({ status: "failed" });
      throw error;
    });
    meeting.finished.catch((error) => console.error(`[Meeting ${meeting.id}] ${error.message}`));
    return { meetingId: meeting.id, record };
  } catch (error) {
    await browser?.close().catch((closeError) => console.error("Chrome close failed:", closeError.message));
    activeMeeting = null;
    await record?.updateOne({ status: "failed" }).catch((updateError) => console.error("Recording update failed:", updateError.message));
    throw error;
  }
};

export function isRecording(userId, meetingId) {
  return Boolean(activeMeeting?.stop && activeMeeting.id === meetingId && activeMeeting.userId === userId);
}

export async function stopMeeting(userId, meetingId) {
  if (!isRecording(userId, meetingId)) {
    throw new MeetingBotError(404, "RECORDING_NOT_FOUND", "There is no active recording for this meeting.");
  }
  const meeting = activeMeeting;
  meeting.stop();
  await meeting.finished;
}

export async function shutdownMeetingBot() {
  const meeting = activeMeeting;
  if (!meeting) return;
  if (meeting.startRecording) await meeting.startRecording.catch(() => {});
  if (meeting.stop) {
    meeting.stop("shutdown");
    await meeting.finished;
    return;
  }
  const browser = await meeting.launch;
  await browser.close();
}

export default RecapAI;
