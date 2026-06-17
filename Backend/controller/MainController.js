import os from "os";
import path from "path";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import Recorder from "./Recoder.js"; // Note: Ensure spelling matches your actual file
import MeetingMonitor from "./meetingMonitor.js";
// Note: I removed your Selenium imports (Builder, chromeDriver) since we are using Puppeteer now

const BASE_URL = process.env.BACKEND_URL ?? "http://localhost:5000";

puppeteer.use(StealthPlugin());

// Helper function to replace deprecated page.waitForTimeout()
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const RecapAI = async (meetUrl, userId, botEmail, botPassword) => {
  console.log(`🚀 Starting RecapAI for meeting: ${meetUrl}`);

  const browser = await puppeteer.launch({
    headless: "new", // MUST be "new" or true for Docker!
    executablePath: '/usr/bin/google-chrome', // Forces Puppeteer to use the Docker-installed Chrome
    args: [
      "--disable-notifications", 
      "--mute-audio", 
      "--enable-automation",
      "--no-sandbox",             // Required for Docker
      "--disable-setuid-sandbox", // Required for Docker
      "--disable-dev-shm-usage",  // CRITICAL: Prevents memory crashes in Docker
      "--disable-gpu"             // Optional but recommended for headless Linux
    ],
    ignoreDefaultArgs: true
  });

  const page = await browser.newPage();
  
  // Grant permissions for mic/camera to bypass popups
  const context = browser.defaultBrowserContext();
  await context.overridePermissions("https://meet.google.com/", ["microphone", "camera", "notifications"]);

  try {
    console.log("🔐 Logging into Google...");
    await page.goto("https://accounts.google.com/signin", { waitUntil: 'networkidle2' });

    // 1. Enter Email
    await page.waitForSelector('input[type="email"]');
    await page.type('input[type="email"]', botEmail, { delay: 100 });
    await page.keyboard.press('Enter');

    // 2. Enter Password
    await delay(3500); // Wait for password transition
    await page.waitForSelector('input[type="password"]', { visible: true });
    await page.type('input[type="password"]', botPassword, { delay: 100 });
    await page.keyboard.press('Enter');
    await page.waitForNavigation({ waitUntil: 'networkidle2' });

    console.log("✅ Logged in. Navigating directly to Meet URL...");
    
    // 3. Go directly to the Meet URL instead of typing the code manually
    await page.goto(meetUrl);
    await delay(5000); // Wait for Meet UI to settle

    console.log("⚙️ Configuring Meet (Muting Mic/Cam)...");
    
    // Turn off cam using Ctrl+E
    await page.keyboard.down('ControlLeft');
    await page.keyboard.press('KeyE');
    await page.keyboard.up('ControlLeft');
    await delay(2000);

    // Turn off mic using Ctrl+D
    await page.keyboard.down('ControlLeft');
    await page.keyboard.press('KeyD');
    await page.keyboard.up('ControlLeft');
    await delay(2000);
    
    console.log("🚪 Joining meeting...");
    // Join Now (Using your Tab logic)
    for (let i = 1; i <= 6; i++) {
        await page.keyboard.press('Tab');
        await delay(800);
    }
    await page.keyboard.press('Enter');
    await delay(4000); // Wait to actually enter the room

    console.log("✅ Joined meeting successfully.");

    // --- YOUR CUSTOM RECORDING & MONITORING LOGIC --- //

    // Extract meeting ID from URL
    const meetingId = new URL(meetUrl).pathname.split("/").filter(Boolean).pop();

    console.log("🎙️ Initializing Recorder...");
    let recorder = new Recorder(meetingId); 
    const recording_Path = await recorder.start();
    console.log("🎬 Recording started at:", recording_Path);

    console.log("👀 Starting Meeting Monitor...");
    // IMPORTANT: We are now passing the Puppeteer `page` object instead of a Selenium `driver`
    const monitor = new MeetingMonitor(page); 
    const endReason = await monitor.waitForMeetingEnd();
    
    console.log(`🛑 Meeting ended. Reason: ${endReason}`);

    // Cleanup
    await browser.close();

  } catch (error) {
    console.error("❌ Critical error in RecapAI flow:", error);
    await page.screenshot({ path: '/app/bot-crash.png' }); // Helpful for Docker debugging
    await browser.close();
  }
};

export default RecapAI;