import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const reservePort = async () => {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  return port;
};

test("API allows credentialed requests only from the configured Pages origin", async () => {
  const port = await reservePort();
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "archive-pages-api-"));
  const apiUrl = `http://127.0.0.1:${port}`;
  const appOrigin = "https://owner.github.io";
  const child = spawn(process.execPath, [fileURLToPath(new URL("../server.js", import.meta.url))], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      HOST: "127.0.0.1",
      PORT: String(port),
      APP_ORIGIN: appOrigin,
      APP_URL: `${appOrigin}/site-web/`,
      API_ORIGIN: "https://arhiva-foto-api.onrender.com",
      DATA_DIR: dataDirectory,
      APP_PASSWORD: "test-password-for-integration",
      SESSION_SECRET: "a".repeat(32),
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      DRIVE_TOKEN_ENCRYPTION_KEY: ""
    },
    stdio: "ignore"
  });

  try {
    let response;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      if (child.exitCode !== null) throw new Error("API server exited before becoming ready.");
      try {
        response = await fetch(`${apiUrl}/api/auth/session`, {
          headers: { Origin: appOrigin }
        });
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }

    assert.ok(response, "API server should become ready");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), appOrigin);
    assert.equal(response.headers.get("access-control-allow-credentials"), "true");

    const preflight = await fetch(`${apiUrl}/api/albums`, {
      method: "OPTIONS",
      headers: {
        Origin: appOrigin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type"
      }
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), appOrigin);
    assert.match(preflight.headers.get("access-control-allow-headers"), /Content-Type/i);

    const login = await fetch(`${apiUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        Origin: appOrigin,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ password: "test-password-for-integration" })
    });
    assert.equal(login.status, 200);
    const sessionCookie = login.headers.get("set-cookie") || "";
    assert.match(sessionCookie, /__Host-archive-session=/);
    assert.match(sessionCookie, /SameSite=None/i);
    assert.match(sessionCookie, /Secure/i);
    assert.match(sessionCookie, /HttpOnly/i);

    const rejected = await fetch(`${apiUrl}/api/auth/session`, {
      headers: { Origin: "https://untrusted.example" }
    });
    assert.equal(rejected.status, 403);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill("SIGTERM");
      await exited;
    }
    await rm(dataDirectory, { recursive: true, force: true });
  }
});
