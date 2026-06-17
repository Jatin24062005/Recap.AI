import { Builder, Browser } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";

async function getChromeDriver() {
const options = new chrome.Options();

// Linux Docker Chromium path
options.setChromeBinaryPath("/usr/bin/chromium");

options.addArguments(
"--no-sandbox",
"--disable-dev-shm-usage",
"--disable-gpu",
"--disable-extensions",
"--disable-notifications",
"--disable-popup-blocking",
"--disable-infobars",
"--disable-blink-features=AutomationControlled",
"--window-size=1920,1080",
"--headless=new"
);

options.addArguments("--use-fake-ui-for-media-stream");
options.addArguments("--enable-usermedia-screen-capturing");
options.addArguments("--allow-running-insecure-content");

options.setUserPreferences({
"profile.default_content_setting_values.media_stream_mic": 2,
"profile.default_content_setting_values.media_stream_camera": 2,
"profile.default_content_setting_values.notifications": 2,
});

// Uncomment later when you create a Linux profile volume
// options.addArguments("--user-data-dir=/chrome-profile");

const service = new chrome.ServiceBuilder()
.enableVerboseLogging()
.loggingTo("/tmp/chromedriver.log");

const driver = await new Builder()
.forBrowser(Browser.CHROME)
.setChromeOptions(options)
.setChromeService(service)
.build();

return driver;
}

export default getChromeDriver;
