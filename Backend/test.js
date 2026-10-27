import puppeteer from "puppeteer";

const browser = await puppeteer.launch({
  headless: false,
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  userDataDir: "C:\\recap-ai-profile",
});

const page = await browser.newPage();

await page.goto("https://myaccount.google.com");

console.log(await page.url());