import { BotManager } from "./src/bot/botManager";

async function runBot(meetUrl: string): Promise<void> {
  const manager = new BotManager();

  try {
    console.log("🔄 Fetching a valid Google account...");
    const { email, path } = await manager.getRandomValidCredential();

    console.log(`✅ Using account: ${email}`);

    // Validate the meet URL format
    if (!meetUrl.startsWith("https://meet.google.com/")) {
      throw new Error("Invalid Google Meet URL format");
    }

    await manager.joinBot(email, path, meetUrl);

    console.log("🎯 Bot operation completed successfully.");

    // Keep the process running
    console.log("🤖 Bot is active. Press Ctrl+C to stop.");
    process.stdin.resume();
  } catch (error: unknown) {
    if (error instanceof Error) {
      console.error(`❌ Bot failed: ${error.message}`);
    } else {
      console.error("❌ Bot failed with unknown error");
    }
    process.exit(1);
  }
}

// -----------------------------
// Run the bot with your meeting link
// -----------------------------
const meetUrl = "https://meet.google.com/pnz-twzd-njo"; // Change this to your Meet link

if (!meetUrl || !meetUrl.startsWith("https://meet.google.com/")) {
  console.error("❌ Invalid Google Meet URL provided!");
  process.exit(1);
}

runBot(meetUrl);
