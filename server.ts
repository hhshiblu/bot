import express from "express";
import { googleLogin } from "./src/bot/googlein";

const app = express();
app.use(express.json());

// Static email to login with
const email = "haque15-4748@diu.edu.bd";

(async () => {
  try {
    // Run googleLogin once on server start
    await googleLogin(email);
    console.log(`✅ Google login complete for ${email}`);

    // Start Express server after login completes
    app.listen(3000, () => {
      console.log("🚀 Server running on http://localhost:3000");
    });
  } catch (error) {
    console.error("❌ Error during Google login:", error);
  }
})();
