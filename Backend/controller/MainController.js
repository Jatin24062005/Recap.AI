import { Builder } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import { joinMeetBot } from "../services/meetingbot.js";
import { injectWebRTCAudio } from "./injectWebRTCAudio.js";
import os from "os";
import path from "path";

const BASE_URL = process.env.BACKEND_URL ?? "http://localhost:5000";

const RecapAI = async (meetUrl, userId) => {
  const options = new chrome.Options();
  const service = new chrome.ServiceBuilder(); 
  console.log("🚀 Launching browser for meet URL:", meetUrl);

  options.setUserPreferences({
    "profile.default_content_setting_values.media_stream_mic": 2,
    "profile.default_content_setting_values.media_stream_camera": 2,
    "profile.default_content_setting_values.notifications": 2,
  });
// Use a FIXED directory, not tmpdir
// First time: manually open Chrome with this profile and log into Google
const PROFILE_DIR = process.env.CHROME_PROFILE_DIR ?? path.join(
  os.homedir(),        // homedir not tmpdir
  ".recap-ai-chrome-profile"
);

options.addArguments(
  `--user-data-dir=${PROFILE_DIR}`,
  "--profile-directory=Default",
);
  options.addArguments(

    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-blink-features=AutomationControlled",
  );
      options.addArguments('--disable-infobars');            // Hides "Chrome is being controlled..."
    options.addArguments('--disable-notifications');       // Blocks web push notification popups
    options.addArguments('--disable-extensions');          // Disables all extensions
    options.addArguments('--disable-gpu');

  const driver = await new Builder()
    .forBrowser("chrome")
    .setChromeOptions(options)
    .setChromeService(service)  
    .build();

  const joinStatus = await joinMeetBot(driver, meetUrl);

  if (joinStatus.status !== "success") {
    await driver.quit();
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