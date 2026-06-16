import { Builder } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import { joinMeetBot } from "../services/meetingbot.js";
import chromeDriver from "./chromeDriver.js";
import { injectWebRTCAudio } from "./injectWebRTCAudio.js";
import os from "os";
import path from "path";
import Recorder from "./Recoder.js";
import MeetingMonitor from "./meetingMonitor.js";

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
 
  const meetingId = new URL(meetUrl).pathname.split("/").filter(Boolean).pop(); // creating a meeting id

  let recoder = new Recorder(meetingId); //recording intialization for the instance
  const recording_Path = await recoder.start();
  
  console.log("🎬 Recording started at:", recording_Path);

   const monitor = new MeetingMonitor(driver);
   const endReason = await monitor.waitForMeetingEnd();
    
 
  console.log("🎬 Recording monitoring started.");
};

export default RecapAI;