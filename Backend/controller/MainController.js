import { Builder } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import { joinMeetBot } from "../services/meetingbot.js";
import chromeDriver from "./chromeDriver.js";
import { injectWebRTCAudio } from "./injectWebRTCAudio.js";
import os from "os";
import path from "path";

const BASE_URL = process.env.BACKEND_URL ?? "http://localhost:5000";

const RecapAI = async (meetUrl, userId) => {
  let driver = await chromeDriver();

  const joinStatus = await joinMeetBot(driver, meetUrl);

  if (joinStatus.status !== "success") {
     driver.quit();
    console.log("❌ Could not join meeting.");
    return;
  }

  console.log("✅ Joined meeting");


    
  // Wait for Meet's RTCPeerConnection to be available
  await driver.wait(
    () => driver.executeScript("return window.RTCPeerConnection !== undefined"),
    15000,
    "RTCPeerConnection never initialized"
  );

  try {
    await injectWebRTCAudio(driver);

    // Guard: wait for forwardToBackend to be injected
    await driver.wait(
      () => driver.executeScript("return typeof window.forwardToBackend === 'function';"),
      10000,
      "forwardToBackend never became available"
    );

    await driver.executeScript(
      `window.forwardToBackend(arguments[0], arguments[1], arguments[2])`,
      `${BASE_URL}/webrtc/offer?userId=${userId}`,
      `${BASE_URL}/webrtc/ice`,
      `${BASE_URL}/webrtc/backend-ice`,
    );

    console.log("🎥 WebRTC forwarding started.");
  } catch (err) {
    console.error("❌ WebRTC setup failed:", err.message);
    return;
  }

  // Poll for meeting exit
  const pollMeeting = async () => {
    try {
      const url = await driver.getCurrentUrl();
      if (!url.includes("meet.google.com") || url.includes("landing")) {
        console.log("🚪 Bot exited meeting.");
        await driver.quit();
        return;
      }
    } catch {
      console.log("⚠️ Browser closed unexpectedly.");
      return;
    }
    setTimeout(pollMeeting, 15000);
  };

  setTimeout(pollMeeting, 15000);
  console.log("🎬 Recording monitoring started.");
};

export default RecapAI;