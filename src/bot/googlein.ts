import { chromium, Browser, BrowserContext, Page } from "playwright";
import fs from "fs";
import path from "path";

/**
 * Manually logs into Google with the given email
 * and stores the Playwright storage state in credentials folder.
 *
 * @param email Google account email address
 */
export async function googleLogin(email: string): Promise<void> {
  const browser: Browser = await chromium.launch({ headless: false }); // Visible for manual login
  const context: BrowserContext = await browser.newContext();
  const page: Page = await context.newPage();

  console.log(`🔑 Please login to Google with: ${email}`);
  await page.goto("https://accounts.google.com/signin");

  console.log(
    `⚠️ After login, close the browser window to save credentials...`
  );
  await page.waitForTimeout(60000); // 60 sec for manual login

  const storagePath: string = path.join("credentials", `${email}.json`);

  // Ensure credentials folder exists
  if (!fs.existsSync("credentials")) {
    fs.mkdirSync("credentials");
  }

  await context.storageState({ path: storagePath });
  console.log(`✅ Credentials saved for ${email} -> ${storagePath}`);

  await browser.close();
}
