import 'chromedriver';
import { Builder } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';
import { startScreenRecording, joinMeetBot } from '../services/meetingbot.js';
import {  injectWebRTCAudio } from './injectWebRTCAudio.js';



const RecapAI = async (meetUrl, userId) => {
  const options = new chrome.Options();
  console.log("🚀 Launching browser for meet URL:", meetUrl)  ;

  options.setUserPreferences({
    'profile.default_content_setting_values.media_stream_mic': 2,
    'profile.default_content_setting_values.media_stream_camera': 2,
    'profile.default_content_setting_values.notifications': 2
  });

options.addArguments(
  '--user-data-dir=C:/recap-ai-profile',
  '--profile-directory=Default',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-blink-features=AutomationControlled'
);


  const driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
  const joinStatus = await joinMeetBot(driver, meetUrl);

  if (joinStatus.status === 'success') {
    
  console.log('✅ Joined meeting');

  // ⏳ wait for Meet + WebRTC to initialize
  await driver.sleep(6000);

  // 🔥 THIS IS THE KEY LINE collecting data line
  await injectWebRTCAudio(driver); // --> we are storing the  audio track in the backend for processing and transcription
  await driver.executeScript(() => {
    console.log("forwardToBackend type:", typeof window.forwardToBackend);
  });
  
  const offerUrl = "http://localhost:5000/webrtc/offer";
  const iceUrl = "http://localhost:5000/webrtc/ice";
  const mediaSession = { offerUrl, iceUrl };

  await driver.executeScript(
     (offerUrl, iceUrl) => {
      console.log("Calling forwardToBackend...");
       window.forwardToBackend(offerUrl, iceUrl);
    },
    mediaSession.offerUrl,
    mediaSession.iceUrl
  );
      // const { ffmpegProcess, filePath } = startScreenRecording();
    console.log('🎥 Screen recording started.');

    const interval = setInterval(async () => {
      try {
        const url = await driver.getCurrentUrl();
        if (!url.includes('meet.google.com') || url.includes('landing')) {
          console.log('🚪 Bot exited meeting.');
          clearInterval(interval);
        }
      } catch (err) {
        console.log('⚠️ Browser probably closed unexpectedly.');
        clearInterval(interval);
      }
    }, 15000);

    console.log("🎬 Recording monitoring started.");
  } else {
    await driver.quit();
    console.log("❌ Could not join meeting.");
  }
};

export default RecapAI;
