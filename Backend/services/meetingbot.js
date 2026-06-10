// meetingbot.js
import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { Builder, By, until, Capabilities } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import dotenv from "dotenv";
import { authenticateWithCdp } from "../controller/authenticateWIthCDp.js";
import { setGuestName } from "../controller/setGuestName.js";
dotenv.config();

// ✅ Setup __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



const joinMeetBot = async (driver, meetUrl) => {
  try {
    const username = process.env.GOOGLE_EMAIL;
    const password = process.env.GOOGLE_PASSWORD;
    const authenticateBot = await authenticateWithCdp(
      meetUrl,
      username,
      password,
      driver,
    );

    if (authenticateBot.status !== "success") {
      console.error("❌ Authentication failed:", authenticateBot.message);
      await driver.quit();
      return { status: "error", message: "Authentication failed" };
    }

    await setGuestName(driver);
    console.log("👤 Guest name set successfully.");


    try {
      const joinBtn = await driver.wait(
        until.elementLocated(
          By.xpath("//span[contains(text(),'Join now')]/ancestor::button"),
        ),
        10000,
      );
      await joinBtn.click();
      console.log("✅ Joined the meeting.");
    } catch {
      const askBtn = await driver.findElement(
        By.xpath("//span[contains(text(),'Ask to join')]/ancestor::button"),
      );
      await askBtn.click();
      console.log("🕓 Asked to join. Waiting for host approval...");
    }

    return {
      status: "success",
      message: "Bot launched and joined the meeting.",
    };
  } catch (err) {
    console.error("🚨 Error in joinMeetBot:", err);
  } finally {
    // Do not quit if you want to keep the bot in meeting
    // await driver.quit();
  }
};

const RECORDINGS_DIR = path.join(__dirname, "../recordings");
if (!fs.existsSync(RECORDINGS_DIR)) fs.mkdirSync(RECORDINGS_DIR);

function startScreenRecording(filename = `recording-${Date.now()}.mkv`) {
  const filePath = path.join(RECORDINGS_DIR, filename);

  const ffmpegProcess = spawn("ffmpeg", [
    "-y",

    // 🎥 Screen capture
    "-f",
    "gdigrab",
    "-framerate",
    "30",
    "-i",
    "desktop",

    // 🎙️ System audio capture
    "-f",
    "dshow",
    "-i",
    "audio=virtual-audio-capturer",

    // ✅ Encoding settings
    "-vcodec",
    "libx264",
    "-acodec",
    "aac",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "30",
    "-crf",
    "23",
    "-t",
    "00:10:00",

    // 📁 Output file
    filePath,
  ]);

  ffmpegProcess.stderr.on("data", (data) => {
    console.log(`🎥 ffmpeg: ${data}`);
  });

  return { ffmpegProcess, filePath };
}

// ✅ ESM
export { startScreenRecording, joinMeetBot };
