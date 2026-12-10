import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export function createTokenStore({ filePath, encryptionKey }) {
  if (!Buffer.isBuffer(encryptionKey) || encryptionKey.length !== 32) {
    throw new Error("Drive token encryption key must contain exactly 32 bytes.");
  }

  async function load() {
    let envelope;
    try {
      envelope = JSON.parse(await readFile(filePath, "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw new Error("Could not read the encrypted Google token store.", { cause: error });
    }

    try {
      const decipher = createDecipheriv(
        "aes-256-gcm",
        encryptionKey,
        Buffer.from(envelope.iv, "base64")
      );
      decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(envelope.ciphertext, "base64")),
        decipher.final()
      ]);
      return JSON.parse(plaintext.toString("utf8"));
    } catch (error) {
      throw new Error("The encrypted Google token store could not be authenticated.", {
        cause: error
      });
    }
  }

  async function save(value) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
    const ciphertext = Buffer.concat([
      cipher.update(JSON.stringify(value), "utf8"),
      cipher.final()
    ]);
    const envelope = JSON.stringify({
      iv: iv.toString("base64"),
      tag: cipher.getAuthTag().toString("base64"),
      ciphertext: ciphertext.toString("base64")
    });
    const directory = path.dirname(filePath);
    const temporaryPath = `${filePath}.${randomBytes(8).toString("hex")}.tmp`;

    await mkdir(directory, { recursive: true, mode: 0o700 });
    try {
      await writeFile(temporaryPath, envelope, { mode: 0o600, flag: "wx" });
      await rename(temporaryPath, filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true });
      throw new Error("Could not safely persist Google Drive credentials.", { cause: error });
    }
  }

  async function clear() {
    await rm(filePath, { force: true });
  }

  return { load, save, clear };
}
