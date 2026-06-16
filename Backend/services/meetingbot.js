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
      await driver.get(meetUrl);
   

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
     "-loglevel", "warning",
 
        // Video input: Xvfb virtual display
        "-f", "x11grab",
        "-framerate", "24",
        "-video_size", "1920x1080",
        "-i", `${DISPLAY}.0`,
 
        // Audio input: PulseAudio virtual sink monitor
        "-f", "pulse",
        "-i", `${PULSE_SINK}.monitor`,
 
        // Video codec: fast H.264
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-pix_fmt", "yuv420p",
        "-crf", "28",           // Quality: lower = better (18–28 is good range)
 
        // Audio codec
        "-c:a", "aac",
        "-b:a", "128k",
 
        // Overwrite if file exists, mp4 output
        "-y",
    filePath,
  ]);

  ffmpegProcess.stderr.on("data", (data) => {
    console.log(`🎥 ffmpeg: ${data}`);
  });

  return { ffmpegProcess, filePath };
}

// ✅ ESM
export { startScreenRecording, joinMeetBot };
