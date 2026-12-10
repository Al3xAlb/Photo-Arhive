import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createTokenStore } from "../lib/token-store.js";

test("token store encrypts and restores credentials", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "photo-archive-"));
  const filePath = path.join(directory, "tokens.enc");
  const store = createTokenStore({ filePath, encryptionKey: Buffer.alloc(32, 7) });
  const credentials = { tokens: { refresh_token: "sensitive-refresh-token" }, email: "studio@example.test" };

  try {
    await store.save(credentials);
    const encryptedFile = await readFile(filePath, "utf8");
    assert.equal(encryptedFile.includes("sensitive-refresh-token"), false);
    assert.deepEqual(await store.load(), credentials);
    await store.clear();
    assert.equal(await store.load(), null);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("token store rejects modified ciphertext", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "photo-archive-"));
  const filePath = path.join(directory, "tokens.enc");
  const store = createTokenStore({ filePath, encryptionKey: Buffer.alloc(32, 3) });

  try {
    await store.save({ tokens: { refresh_token: "secret" } });
    const envelope = JSON.parse(await readFile(filePath, "utf8"));
    envelope.ciphertext = Buffer.from("tampered").toString("base64");
    await writeFile(filePath, JSON.stringify(envelope));
    await assert.rejects(store.load(), /could not be authenticated/i);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
