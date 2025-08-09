import fs from "fs";
import path from "path";

export interface Credential {
  email: string;
  path: string;
}

/**
 * Reads all credential JSON files from the 'credentials' folder,
 * and returns an array of Credential objects.
 */
export function getAllCredentials(): Credential[] {
  const dir = path.resolve("credentials");
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => ({
      email: file.replace(".json", ""),
      path: path.join(dir, file),
    }));
}

/**
 * Deletes the credential JSON file for the specified email if it exists.
 * @param email - The email whose credential file to remove.
 */
export function removeCredential(email: string): void {
  const filePath = path.join("credentials", `${email}.json`);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    console.log(`🗑️ Removed expired credentials for ${email}`);
  }
}
