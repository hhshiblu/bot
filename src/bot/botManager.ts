import { chromium } from "playwright";
import type { Browser, BrowserContext, Page } from "playwright";
import { getAllCredentials, removeCredential } from "../../utils/fileHelper";

interface Credential {
  email: string;
  path: string;
}

export class BotManager {
  private credentials: Credential[];

  constructor() {
    this.credentials = getAllCredentials();
  }

  /**
   * Picks a random valid Google credential from stored credentials.
   * Removes expired credentials automatically.
   * @returns A valid credential object
   * @throws Error if no valid credentials found
   */
  async getRandomValidCredential(): Promise<Credential> {
    if (this.credentials.length === 0) {
      throw new Error("❌ No credentials found.");
    }

    while (this.credentials.length > 0) {
      const randomIndex = Math.floor(Math.random() * this.credentials.length);
      const credential = this.credentials[randomIndex];
      const { email, path } = credential;

      console.log(`🔍 Checking credential: ${email}`);

      let browser: Browser | null = null;
      try {
        browser = await chromium.launch({ headless: true });
        const context: BrowserContext = await browser.newContext({
          storageState: path,
        });
        const page: Page = await context.newPage();

        await page.goto("https://mail.google.com/mail/u/0/", {
          timeout: 15000,
        });

        if (page.url().includes("mail.google.com")) {
          console.log(`✅ Credential valid: ${email}`);
          await browser.close();
          return credential;
        }
      } catch (error) {
        console.log(`⚠️ Credential expired or invalid for ${email}`);
        removeCredential(email);
        this.credentials = getAllCredentials();
      } finally {
        if (browser) {
          await browser.close();
        }
      }
    }

    throw new Error("❌ No valid credentials available.");
  }

  /**
   * Joins Google Meet using provided credential and meeting URL.
   * Mutes camera and microphone before joining.
   * @param email Email of the credential being used
   * @param credentialPath Path to storage state file
   * @param meetUrl Google Meet URL to join
   */
  async joinBot(
    email: string,
    credentialPath: string,
    meetUrl: string
  ): Promise<void> {
    // Create a persistent user data directory
    const userDataDir = `./chrome-user-data-${email.replace(/[@.]/g, "_")}`;

    const browser = await chromium.launch({
      headless: false,
      args: [
        `--user-data-dir=${userDataDir}`,
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        "--disable-web-security",
        "--allow-running-insecure-content",
        "--disable-features=VizDisplayCompositor",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-background-timer-throttling",
        "--disable-backgrounding-occluded-windows",
        "--disable-renderer-backgrounding",
        "--profile-directory=Default",
      ],
    });

    // Don't use storageState if we're using user-data-dir
    const context = await browser.newContext({
      permissions: ["microphone", "camera"],
      viewport: { width: 1366, height: 768 },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    });

    const page = await context.newPage();
    console.log(`🚀 Joining meeting as: ${email}`);

    try {
      // First, login to Google if not already logged in
      console.log("🔐 Checking login status...");
      await page.goto("https://accounts.google.com/", {
        waitUntil: "networkidle",
        timeout: 30000,
      });

      // Check if we need to login
      if (
        page.url().includes("accounts.google.com") &&
        !page.url().includes("myaccount")
      ) {
        console.log("🔑 Need to login first...");

        // Try to use the stored credential for login
        try {
          // Load the storage state for login
          const storageState = require(credentialPath);
          await context.addCookies(storageState.cookies);

          // Navigate to Gmail to verify login
          await page.goto("https://mail.google.com/mail/u/0/", {
            timeout: 15000,
          });

          if (!page.url().includes("mail.google.com")) {
            throw new Error("Login failed");
          }
        } catch (error) {
          console.log(
            "⚠️ Automatic login failed. Please login manually in the browser window."
          );
          console.log("⏳ Waiting 30 seconds for manual login...");
          await page.waitForTimeout(30000);
        }
      }

      // Navigate to the meet URL
      console.log("📹 Navigating to Meet...");
      await page.goto(meetUrl, {
        waitUntil: "networkidle",
        timeout: 30000,
      });

      // Wait for the page to load completely
      await page.waitForTimeout(5000);

      // Check for workspace policy error
      const policyError = await page
        .locator("text=You can't create a meeting yourself")
        .isVisible();
      if (policyError) {
        console.log(
          "⚠️ Workspace policy detected. Trying alternative approach..."
        );

        // Try refreshing the page
        await page.reload({ waitUntil: "networkidle" });
        await page.waitForTimeout(3000);
      }

      // Try to dismiss any initial popups or notifications
      try {
        await page.click('[data-dismiss="true"]', { timeout: 2000 });
      } catch {
        // Ignore if no popup to dismiss
      }

      // Mute camera and microphone before joining
      console.log("🔇 Muting camera and microphone...");

      // Try different methods to mute camera
      try {
        // Method 1: Keyboard shortcut
        await page.keyboard.press("Control+e");
        await page.waitForTimeout(1000);
        await page.keyboard.press("Control+d");
        await page.waitForTimeout(1000);
      } catch (error) {
        console.log("⚠️ Keyboard shortcuts failed, trying button clicks...");
      }

      // Try to find and click camera/mic buttons
      try {
        // Look for camera button
        const cameraButton = page
          .locator('[data-tooltip*="camera" i], [aria-label*="camera" i]')
          .first();
        if (await cameraButton.isVisible({ timeout: 3000 })) {
          await cameraButton.click();
          console.log("📷 Camera muted");
        }
      } catch {
        console.log("⚠️ Could not find camera button");
      }

      try {
        // Look for microphone button
        const micButton = page
          .locator(
            '[data-tooltip*="microphone" i], [aria-label*="microphone" i]'
          )
          .first();
        if (await micButton.isVisible({ timeout: 3000 })) {
          await micButton.click();
          console.log("🎤 Microphone muted");
        }
      } catch {
        console.log("⚠️ Could not find microphone button");
      }

      // Wait a bit more for the page to stabilize
      await page.waitForTimeout(3000);

      // Try multiple selectors for the join button
      const joinButtonSelectors = [
        'button:has-text("Join now")',
        'button:has-text("Ask to join")',
        '[data-tooltip="Join now"]',
        '[aria-label="Join now"]',
        '[aria-label="Ask to join"]',
        'button[data-action="join"]',
        ".join-button",
        '[role="button"]:has-text("Join")',
        'button:text("Join")',
        'div[role="button"]:has-text("Join")',
        '[data-idom-class*="join" i]',
      ];

      let joined = false;
      for (const selector of joinButtonSelectors) {
        try {
          console.log(`🔍 Trying selector: ${selector}`);
          await page.click(selector, { timeout: 5000 });
          console.log(`✅ Joined meet using selector: ${selector}`);
          joined = true;
          break;
        } catch (error) {
          console.log(`⚠️ Selector failed: ${selector}`);
          continue;
        }
      }

      if (!joined) {
        console.log("🔍 Trying to find any clickable join element...");

        // Last resort: look for any element containing "join" text
        try {
          const joinElement = await page
            .locator('*:has-text("Join"):not(span):not(div:has(button))')
            .first();
          if (await joinElement.isVisible({ timeout: 5000 })) {
            await joinElement.click();
            console.log("✅ Joined meet using text-based selector");
            joined = true;
          }
        } catch {
          console.log("⚠️ No join element found with text-based selector");
        }
      }

      if (!joined) {
        // Take a screenshot for debugging
        await page.screenshot({
          path: `debug-${email.replace("@", "_at_")}.png`,
        });
        console.log(
          `📸 Screenshot saved for debugging: debug-${email.replace(
            "@",
            "_at_"
          )}.png`
        );

        console.log("🔍 Available buttons on page:");
        const buttons = await page.locator("button").all();
        for (const button of buttons) {
          try {
            const text = await button.textContent();
            if (text) {
              console.log(`  - Button: "${text}"`);
            }
          } catch (e) {
            // Skip if can't get text
          }
        }

        throw new Error(`❌ Could not find join button for ${email}`);
      }

      // Wait a bit to ensure we've joined
      await page.waitForTimeout(5000);
      console.log(`🎉 Successfully joined the meeting!`);
    } catch (error) {
      console.error(`❌ Failed to join meeting: ${error}`);
      await context.close();
      throw error;
    }

    // Keep the browser open to stay in the meeting
    console.log("🤖 Bot is now in the meeting. Browser will remain open.");
  }
}
