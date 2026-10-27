import puppeteer from "puppeteer";

import Recorder from "./Recoder.js";
import MeetingMonitor from "./meetingMonitor.js";

const BASE_URL =
  process.env.BACKEND_URL ?? "http://localhost:5000";

const delay = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const CHROME_PROFILE = "/app/chrome-profile";
const CHROME_PATH =
  process.env.CHROME_PATH || "/usr/bin/google-chrome";

/**
 * Check whether the Chrome profile is already
 * authenticated with Google.
 *
 * IMPORTANT:
 * This function DOES NOT perform login.
 * If Google asks for login, it throws an error.
 */
const ensureGoogleSignedIn = async (page) => {
  console.log("========================================");
  console.log("🔐 Checking Google authentication...");
  console.log("========================================");

  await page.goto("https://myaccount.google.com/", {
    waitUntil: "domcontentloaded",
    timeout: 30000,
  });

  await delay(3000);

  const currentUrl = page.url();

  console.log("🌐 Google URL:", currentUrl);

  // ------------------------------------------------
  // Check if Google redirected us to login
  // ------------------------------------------------

  const isLoginUrl =
    currentUrl.includes("accounts.google.com/signin") ||
    currentUrl.includes("accounts.google.com/v3/signin") ||
    currentUrl.includes("accounts.google.com/ServiceLogin");

  if (isLoginUrl) {
    throw new Error(
      "GOOGLE_NOT_SIGNED_IN: Chrome profile is not logged into Google."
    );
  }

  // ------------------------------------------------
  // Inspect page
  // ------------------------------------------------

  const pageData = await page.evaluate(() => {
    const bodyText =
      document.body?.innerText?.toLowerCase() || "";

    return {
      title: document.title,
      bodyText: bodyText.slice(0, 10000),
    };
  });

  console.log("📄 Google page title:", pageData.title);

  // ------------------------------------------------
  // Detect obvious login screen
  // ------------------------------------------------

  const loginTextDetected =
    pageData.bodyText.includes(
      "sign in to your google account"
    ) ||
    pageData.bodyText.includes(
      "sign in to continue to google"
    );

  if (loginTextDetected) {
    throw new Error(
      "GOOGLE_NOT_SIGNED_IN: Google login screen detected."
    );
  }

  // ------------------------------------------------
  // Check for account-related UI
  // ------------------------------------------------

  const accountInfo = await page.evaluate(() => {
    const selectors = [
      '[aria-label*="Google Account"]',
      '[aria-label*="Account"]',
      '[aria-label*="account"]',
    ];

    for (const selector of selectors) {
      const element =
        document.querySelector(selector);

      if (element) {
        return {
          found: true,
          ariaLabel:
            element.getAttribute("aria-label"),
        };
      }
    }

    return {
      found: false,
    };
  });

  if (!accountInfo.found) {
    console.log(
      "⚠️ Could not positively identify Google account UI."
    );

    // Save screenshot for debugging
    await page.screenshot({
      path: "/app/google-auth-check.png",
      fullPage: true,
    });

    throw new Error(
      "GOOGLE_AUTH_UNKNOWN: Could not verify Google authentication."
    );
  }

  console.log("✅ Google account detected.");
  console.log(
    "👤 Account UI:",
    accountInfo.ariaLabel
  );

  return true;
};

const RecapAI = async (meetUrl, userId) => {
  console.log("========================================");
  console.log("🚀 Starting RecapAI");
  console.log("========================================");

  console.log("Meeting:", meetUrl);
  console.log("User:", userId);
  console.log("DISPLAY:", process.env.DISPLAY);
  console.log("Chrome:", CHROME_PATH);
  console.log("Profile:", CHROME_PROFILE);

  let browser;

  try {
    // ========================================
    // Launch Chrome
    // ========================================

    console.log("🌐 Launching Chrome...");

   browser = await puppeteer.launch({
  headless: false,

  executablePath: "/usr/bin/google-chrome",

  userDataDir: "/app/chrome-profile",

  dumpio: true,

  timeout: 60000,

  args: [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",

    "--disable-gpu",
    "--disable-software-rasterizer",

    "--no-first-run",
    "--no-default-browser-check",

    "--window-size=1920,1080",

    "--autoplay-policy=no-user-gesture-required",

    "--use-fake-ui-for-media-stream",
  ],

  defaultViewport: {
    width: 1920,
    height: 1080,
  },
});

    console.log("✅ Chrome launched successfully");

    // ========================================
    // Create page
    // ========================================

    const page = await browser.newPage();

    console.log("✅ New page created");

    // ========================================
    // Google Meet permissions
    // ========================================

    const context =
      browser.defaultBrowserContext();

    await context.overridePermissions(
      "https://meet.google.com/",
      [
        "microphone",
        "camera",
        "notifications",
      ]
    );

    console.log("✅ Meet permissions configured");

    // ========================================
    // CHECK GOOGLE LOGIN
    // ========================================

    await ensureGoogleSignedIn(page);

    console.log(
      "✅ Google authentication verified"
    );

    // ========================================
    // Open Meet
    // ========================================

    console.log("🔐 Going to Meet...");

    await page.goto(meetUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });

    console.log("📍 Meet page loaded");

    await delay(8000);

    // ========================================
    // Screenshot
    // ========================================

    await page.screenshot({
      path: "/app/meet-loaded.png",
      fullPage: true,
    });

    console.log(
      "📸 Screenshot saved: /app/meet-loaded.png"
    );

    // ========================================
    // Turn camera OFF
    // ========================================

    try {
      await page.keyboard.down("Control");
      await page.keyboard.press("E");
      await page.keyboard.up("Control");

      console.log("📷 Camera shortcut executed");
    } catch (error) {
      console.log(
        "⚠️ Camera shortcut failed:",
        error.message
      );
    }

    // ========================================
    // Turn microphone OFF
    // ========================================

    try {
      await page.keyboard.down("Control");
      await page.keyboard.press("D");
      await page.keyboard.up("Control");

      console.log("🎤 Microphone shortcut executed");
    } catch (error) {
      console.log(
        "⚠️ Microphone shortcut failed:",
        error.message
      );
    }

    // ========================================
    // Inspect Meet UI
    // ========================================

    console.log("🔍 Looking for Join button...");

    await delay(3000);

    const buttons = await page.evaluate(() => {
      return [
        ...document.querySelectorAll("button"),
      ].map((button) => ({
        text: button.innerText?.trim(),
        ariaLabel:
          button.getAttribute("aria-label"),
        title:
          button.getAttribute("title"),
      }));
    });

    console.log("🔘 Meet buttons:");
    console.dir(buttons, {
      depth: null,
    });

    // ========================================
    // Find Join button
    // ========================================

    await page.waitForFunction(
      () => {
        const buttons = [
          ...document.querySelectorAll("button"),
        ];

        return buttons.some((btn) => {
          const text =
            btn.innerText?.trim() || "";

          const aria =
            btn.getAttribute("aria-label") || "";

          return (
            text.includes("Join now") ||
            text.includes("Ask to join") ||
            text === "Join" ||
            aria.includes("Join") ||
            aria.includes("Ask to join")
          );
        });
      },
      {
        timeout: 30000,
      }
    );

    console.log("✅ Join button found");

    // ========================================
    // Click Join
    // ========================================

    const joined = await page.evaluate(() => {
      const buttons = [
        ...document.querySelectorAll("button"),
      ];

      const joinBtn = buttons.find((btn) => {
        const text =
          btn.innerText?.trim() || "";

        const aria =
          btn.getAttribute("aria-label") || "";

        return (
          text.includes("Join now") ||
          text.includes("Ask to join") ||
          text === "Join" ||
          aria.includes("Join") ||
          aria.includes("Ask to join")
        );
      });

      if (!joinBtn) {
        return false;
      }

      joinBtn.click();

      return true;
    });

    await page.screenshot({
      path: "/app/joined-meet.png",
      fullPage: true,
    });

    if (!joined) {
      throw new Error(
        "Could not find Join button."
      );
    }

    console.log(
      "✅ Join button clicked"
    );

    await delay(10000);

    console.log(
      "✅ Successfully entered Google Meet"
    );

    // ========================================
    // Recorder / MeetingMonitor
    // ========================================

    // Continue your existing logic here.

  } catch (error) {
    console.error(
      "========================================"
    );

    console.error(
      "❌ RecapAI FAILED"
    );

    console.error(error);

    console.error(
      "========================================"
    );

    // ----------------------------------------
    // Crash screenshot
    // ----------------------------------------

    try {
      if (browser) {
        const pages =
          await browser.pages();

        if (pages.length > 0) {
          await pages[pages.length - 1].screenshot({
            path: "/app/bot-crash.png",
            fullPage: true,
          });

          console.log(
            "📸 Crash screenshot:"
          );

          console.log(
            "/app/bot-crash.png"
          );
        }
      }
    } catch (screenshotError) {
      console.error(
        "Screenshot failed:",
        screenshotError.message
      );
    }

    // ----------------------------------------
    // Close Chrome
    // ----------------------------------------

    if (browser) {
      try {
        await browser.close();
      } catch (closeError) {
        console.error(
          "Chrome close error:",
          closeError.message
        );
      }
    }

    throw error;
  }
};

export default RecapAI;