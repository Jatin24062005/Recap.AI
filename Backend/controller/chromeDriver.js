import { Browser, Builder } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";
import { Options } from "selenium-webdriver/chrome.js";
import os from "os";
import path from "path";

async function getChromeDriver() {
  const options = new Options({});
  options.addArguments("--disable-blink-features=AutomationControlled");
  options.addArguments("--use-fake-ui-for-media-stream");
  options.addArguments("--window-size=1080,720");
  options.addArguments("--auto-select-desktop-capture-source=[RECORD]");
  options.addArguments("--auto-select-desktop-capture-source=[RECORD]");
  options.addArguments("--enable-usermedia-screen-capturing");
  options.addArguments('--auto-select-tab-capture-source-by-title="Meet"');
  options.addArguments("--allow-running-insecure-content");
  options.addArguments("--disable-user-media-security=true");
  options.addArguments("--disable-popup-blocking");
  
  
  options.setUserPreferences({
    "profile.default_content_setting_values.media_stream_mic": 2,
    "profile.default_content_setting_values.media_stream_camera": 2,
    "profile.default_content_setting_values.notifications": 2,
  });
// Use a FIXED directory, not tmpdir
// First time: manually open Chrome with this profile and log into Google
options.set("prefs", {
    "profile.default_content_setting_values.media_stream_mic": 2,
    "profile.default_content_setting_values.media_stream_camera": 2,
    "profile.default_content_setting_values.notifications": 2,
})

options.addArguments(
  `--user-data-dir=C:\\recap-ai-profile`,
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

let driver = await new Builder()
    .forBrowser(Browser.CHROME)
    .setChromeOptions(options)
    .build();
  return driver;
}

export default getChromeDriver;