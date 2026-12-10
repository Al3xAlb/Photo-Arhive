import "dotenv/config";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { chmod, mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import multer from "multer";
import { google } from "googleapis";
import { createTokenStore } from "./lib/token-store.js";

const rootPath = path.dirname(fileURLToPath(import.meta.url));
const port = Number.parseInt(process.env.PORT || "4173", 10);
const host = process.env.HOST || "127.0.0.1";
const appOrigin = new URL(process.env.APP_ORIGIN || `http://localhost:${port}`);
const appUrl = new URL(process.env.APP_URL || `${appOrigin.origin}/`);
const apiOrigin = new URL(
  process.env.API_ORIGIN || process.env.RENDER_EXTERNAL_URL || `http://localhost:${port}`
);
const isProduction = process.env.NODE_ENV === "production";
const redirectUri = process.env.OAUTH_REDIRECT_URI || `${apiOrigin.origin}/auth/google/callback`;
const dataPath = path.resolve(rootPath, process.env.DATA_DIR || ".data");
const uploadPath = path.join(dataPath, "uploads");
const sessionSecret = process.env.SESSION_SECRET || "";
const appPassword = process.env.APP_PASSWORD || "";
const encryptionKey = process.env.DRIVE_TOKEN_ENCRYPTION_KEY
  ? Buffer.from(process.env.DRIVE_TOKEN_ENCRYPTION_KEY.trim(), "base64")
  : null;
const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID &&
  process.env.GOOGLE_CLIENT_SECRET &&
  encryptionKey?.length === 32
);
const ownerAuthConfigured = appPassword.length >= 12 && sessionSecret.length >= 32;
const sessionCookieName = isProduction ? "__Host-archive-session" : "archive-session";
const stateCookieName = isProduction ? "__Host-google-oauth-state" : "google-oauth-state";
const sessionLifetimeSeconds = 12 * 60 * 60;
const oauthStateLifetimeSeconds = 10 * 60;
const oauthScopes = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/drive.file"
];
const tokenStore = googleConfigured
  ? createTokenStore({
      filePath: path.join(dataPath, "google-tokens.enc"),
      encryptionKey
    })
  : null;

if (isProduction && (appOrigin.protocol !== "https:" || apiOrigin.protocol !== "https:")) {
  throw new Error("APP_ORIGIN and API_ORIGIN must use HTTPS when NODE_ENV=production.");
}
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port.");
}
if (appOrigin.pathname !== "/" || appOrigin.search || appOrigin.hash) {
  throw new Error("APP_ORIGIN must contain only the site origin, without a path or query.");
}
if (appUrl.origin !== appOrigin.origin || appUrl.search || appUrl.hash) {
  throw new Error("APP_URL must use APP_ORIGIN and may contain only a path.");
}
if (!appUrl.pathname.endsWith("/")) appUrl.pathname += "/";
if (apiOrigin.pathname !== "/" || apiOrigin.search || apiOrigin.hash) {
  throw new Error("API_ORIGIN must contain only the API origin, without a path or query.");
}
if (redirectUri !== `${apiOrigin.origin}/auth/google/callback`) {
  throw new Error("OAUTH_REDIRECT_URI must be API_ORIGIN/auth/google/callback.");
}
if (process.env.DRIVE_TOKEN_ENCRYPTION_KEY && encryptionKey.length !== 32) {
  throw new Error("DRIVE_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
}

const app = express();
const loginAttempts = new Map();
const oauthClient = () =>
  new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    redirectUri
  );

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (isProduction) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'"
  );
  next();
});
app.use((req, res, next) => {
  if (!req.path.startsWith("/api/")) return next();
  const origin = req.get("Origin");
  if (!origin) return next();
  if (origin !== appOrigin.origin) {
    return res.status(403).json({ error: "Cererea nu provine de la acest site." });
  }

  res.vary("Origin");
  res.setHeader("Access-Control-Allow-Origin", appOrigin.origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Accept, Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: false, limit: "16kb" }));
app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && req.path.startsWith("/api/")) {
    if (req.get("origin") !== appOrigin.origin) {
      return res.status(403).json({ error: "Cererea nu provine de la acest site." });
    }
  }
  next();
});

function setCookie(res, name, value, maxAge) {
  const attributes = [
    `${name}=${value}`,
    "Path=/",
    "HttpOnly",
    `SameSite=${isProduction ? "None" : "Lax"}`,
    `Max-Age=${maxAge}`
  ];
  if (isProduction) attributes.push("Secure");
  res.append("Set-Cookie", attributes.join("; "));
}

function clearCookie(res, name) {
  const attributes = [
    `${name}=`,
    "Path=/",
    "HttpOnly",
    `SameSite=${isProduction ? "None" : "Lax"}`,
    "Max-Age=0"
  ];
  if (isProduction) attributes.push("Secure");
  res.append("Set-Cookie", attributes.join("; "));
}

function appRedirect(driveStatus) {
  const destination = new URL(appUrl);
  destination.searchParams.set("drive", driveStatus);
  return destination.href;
}

function readCookie(req, name) {
  const prefix = `${name}=`;
  const value = (req.headers.cookie || "")
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix));
  return value ? value.slice(prefix.length) : "";
}

function sign(value) {
  return createHmac("sha256", sessionSecret).update(value).digest("base64url");
}

function createSessionCookie() {
  const payload = Buffer.from(
    JSON.stringify({ expiresAt: Date.now() + sessionLifetimeSeconds * 1000 })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function hasAdminSession(req) {
  if (!ownerAuthConfigured) return false;
  const [payload, signature, extra] = readCookie(req, sessionCookieName).split(".");
  if (!payload || !signature || extra) return false;

  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Number.isFinite(session.expiresAt) && session.expiresAt > Date.now();
  } catch {
    return false;
  }
}

function requireOwner(req, res, next) {
  if (!ownerAuthConfigured) {
    return res.status(503).json({
      error: "Configurează APP_PASSWORD și SESSION_SECRET în fișierul .env."
    });
  }
  if (!hasAdminSession(req)) {
    return res.status(401).json({ error: "Autentifică-te pentru a continua." });
  }
  next();
}

function requireGoogle(res) {
  if (!googleConfigured) {
    res.status(503).json({
      error: "Configurează acreditările Google OAuth și cheia de criptare în fișierul .env."
    });
    return false;
  }
  return true;
}

function normalizeText(value, label, maxBytes) {
  if (typeof value !== "string") {
    throw Object.assign(new Error(`${label} este obligatoriu.`), { status: 400 });
  }
  const normalized = value.trim();
  if (!normalized || Buffer.byteLength(normalized, "utf8") > maxBytes) {
    throw Object.assign(new Error(`${label} este gol sau prea lung.`), { status: 400 });
  }
  return normalized;
}

async function loadDriveAuth() {
  if (!requireGoogleResult()) throw Object.assign(new Error("Google Drive nu este configurat."), { status: 503 });
  const stored = await tokenStore.load();
  if (!stored?.tokens?.refresh_token) {
    throw Object.assign(new Error("Conectează mai întâi Google Drive."), { status: 409 });
  }

  const auth = oauthClient();
  auth.setCredentials(stored.tokens);
  auth.on("tokens", (updatedTokens) => {
    stored.tokens = { ...stored.tokens, ...updatedTokens };
    void tokenStore.save(stored).catch((error) => {
      console.error("Google token refresh could not be persisted:", error.message);
    });
  });
  return { auth, stored, drive: google.drive({ version: "v3", auth }) };
}

function requireGoogleResult() {
  return googleConfigured;
}

async function ensureRootFolder(drive) {
  const query = [
    "mimeType = 'application/vnd.google-apps.folder'",
    "trashed = false",
    "appProperties has { key='isPhotoArchiveRoot' and value='true' }"
  ].join(" and ");
  const existing = await drive.files.list({
    q: query,
    pageSize: 1,
    fields: "files(id,name)"
  });
  if (existing.data.files?.[0]) return existing.data.files[0].id;

  const created = await drive.files.create({
    requestBody: {
      name: "Arhivă foto",
      mimeType: "application/vnd.google-apps.folder",
      appProperties: { isPhotoArchiveRoot: "true" }
    },
    fields: "id"
  });
  return created.data.id;
}

async function findAlbum(drive, albumId) {
  const result = await drive.files.get({
    fileId: albumId,
    fields: "id,name,mimeType,parents,appProperties,webViewLink"
  });
  const file = result.data;
  if (
    file.mimeType !== "application/vnd.google-apps.folder" ||
    file.appProperties?.isPhotoArchiveAlbum !== "true"
  ) {
    throw Object.assign(new Error("Albumul nu a fost găsit."), { status: 404 });
  }
  const rootId = await ensureRootFolder(drive);
  if (!file.parents?.includes(rootId)) {
    throw Object.assign(new Error("Albumul nu aparține arhivei foto."), { status: 404 });
  }
  return file;
}

const uploadLimitBytes = Number.parseInt(process.env.MAX_UPLOAD_BYTES || "104857600", 10);
const uploadLimitFiles = Number.parseInt(process.env.MAX_UPLOAD_FILES || "10", 10);
if (!Number.isInteger(uploadLimitBytes) || uploadLimitBytes < 1) {
  throw new Error("MAX_UPLOAD_BYTES must be a positive integer.");
}
if (!Number.isInteger(uploadLimitFiles) || uploadLimitFiles < 1) {
  throw new Error("MAX_UPLOAD_FILES must be a positive integer.");
}
const uploadMiddleware = multer({
  storage: multer.diskStorage({
    destination: async (_req, _file, callback) => {
      try {
        await mkdir(uploadPath, { recursive: true, mode: 0o700 });
        callback(null, uploadPath);
      } catch (error) {
        callback(error);
      }
    },
    filename: (_req, file, callback) => {
      const extension = path.extname(path.basename(file.originalname)).slice(0, 12);
      callback(null, `${randomBytes(16).toString("hex")}${extension}`);
    }
  }),
  limits: {
    fileSize: uploadLimitBytes,
    files: uploadLimitFiles
  },
  fileFilter: (_req, file, callback) => {
    const allowedTypes = new Set([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/heic",
      "image/heif",
      "image/tiff"
    ]);
    if (!allowedTypes.has(file.mimetype)) {
      callback(Object.assign(new Error("Formatul imaginii nu este acceptat."), { status: 400 }));
      return;
    }
    callback(null, true);
  }
});

app.get("/", (_req, res) => res.sendFile(path.join(rootPath, "index.html")));
app.get("/app.js", (_req, res) => res.sendFile(path.join(rootPath, "app.js")));
app.get("/config.js", (_req, res) => res.sendFile(path.join(rootPath, "config.js")));
app.get("/styles.css", (_req, res) => res.sendFile(path.join(rootPath, "styles.css")));
app.get("/legal.html", (_req, res) => res.sendFile(path.join(rootPath, "legal.html")));
app.use("/assets", express.static(path.join(rootPath, "assets"), {
  immutable: isProduction,
  maxAge: isProduction ? "7d" : 0
}));

app.get("/api/auth/session", (req, res) => {
  res.json({
    enabled: ownerAuthConfigured,
    authenticated: hasAdminSession(req),
    googleConfigured
  });
});

app.post("/api/auth/login", (req, res) => {
  if (!ownerAuthConfigured) {
    return res.status(503).json({
      error: "Configurează APP_PASSWORD și SESSION_SECRET în fișierul .env."
    });
  }

  const now = Date.now();
  if (loginAttempts.size > 1000) {
    for (const [ip, value] of loginAttempts) {
      if (value.resetAt <= now) loginAttempts.delete(ip);
    }
  }
  const address = req.ip || "unknown";
  const attempt = loginAttempts.get(address);
  if (attempt && attempt.resetAt > now && attempt.count >= 8) {
    return res.status(429).json({ error: "Prea multe încercări. Încearcă din nou în 15 minute." });
  }
  if (!attempt || attempt.resetAt <= now) {
    loginAttempts.set(address, { count: 0, resetAt: now + 15 * 60 * 1000 });
  }

  const submitted = typeof req.body?.password === "string" ? req.body.password : "";
  const expectedHash = createHmac("sha256", sessionSecret).update(appPassword).digest();
  const submittedHash = createHmac("sha256", sessionSecret).update(submitted).digest();
  if (!timingSafeEqual(expectedHash, submittedHash)) {
    const currentAttempt = loginAttempts.get(address);
    currentAttempt.count += 1;
    return res.status(401).json({ error: "Parola nu este corectă." });
  }

  loginAttempts.delete(address);
  setCookie(res, sessionCookieName, createSessionCookie(), sessionLifetimeSeconds);
  res.json({ authenticated: true });
});

app.post("/api/auth/logout", requireOwner, (_req, res) => {
  clearCookie(res, sessionCookieName);
  res.setHeader("Clear-Site-Data", '"cookies"');
  res.status(204).end();
});

app.post("/api/drive/oauth/start", requireOwner, (req, res) => {
  if (!requireGoogle(res)) return;
  const state = randomBytes(32).toString("base64url");
  setCookie(res, stateCookieName, state, oauthStateLifetimeSeconds);
  const url = oauthClient().generateAuthUrl({
    access_type: "offline",
    include_granted_scopes: true,
    prompt: "consent",
    scope: oauthScopes,
    state
  });
  res.json({ url });
});

app.get("/auth/google/callback", requireOwner, async (req, res, next) => {
  const expectedState = readCookie(req, stateCookieName);
  const receivedState = typeof req.query.state === "string" ? req.query.state : "";
  clearCookie(res, stateCookieName);

  if (
    !expectedState ||
    !receivedState ||
    Buffer.byteLength(expectedState) !== Buffer.byteLength(receivedState) ||
    !timingSafeEqual(Buffer.from(expectedState), Buffer.from(receivedState))
  ) {
    return res.redirect(appRedirect("error"));
  }
  if (req.query.error || typeof req.query.code !== "string") {
    return res.redirect(appRedirect("error"));
  }

  try {
    const auth = oauthClient();
    const { tokens } = await auth.getToken(req.query.code);
    const prior = await tokenStore.load();
    auth.setCredentials({
      ...prior?.tokens,
      ...tokens,
      refresh_token: tokens.refresh_token || prior?.tokens?.refresh_token
    });

    const profile = await google.oauth2({ version: "v2", auth }).userinfo.get();
    if (!profile.data.email) {
      throw new Error("Google did not return an email address for this account.");
    }
    await tokenStore.save({
      tokens: auth.credentials,
      email: profile.data.email
    });
    res.redirect(appRedirect("connected"));
  } catch (error) {
    next(error);
  }
});

app.get("/api/drive/status", requireOwner, async (_req, res, next) => {
  try {
    if (!requireGoogle(res)) return;
    const stored = await tokenStore.load();
    res.json({
      configured: true,
      connected: Boolean(stored?.tokens?.refresh_token),
      account: stored?.email || null
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/drive/disconnect", requireOwner, async (_req, res, next) => {
  try {
    if (!requireGoogle(res)) return;
    const stored = await tokenStore.load();
    if (stored?.tokens?.refresh_token) {
      const auth = oauthClient();
      auth.setCredentials(stored.tokens);
      await auth.revokeCredentials();
    }
    await tokenStore.clear();
    res.json({ connected: false });
  } catch (error) {
    next(error);
  }
});

app.get("/api/albums", requireOwner, async (_req, res, next) => {
  try {
    if (!requireGoogle(res)) return;
    const { drive } = await loadDriveAuth();
    const rootId = await ensureRootFolder(drive);
    const result = await drive.files.list({
      q: [
        `'${rootId}' in parents`,
        "mimeType = 'application/vnd.google-apps.folder'",
        "trashed = false",
        "appProperties has { key='isPhotoArchiveAlbum' and value='true' }"
      ].join(" and "),
      orderBy: "createdTime desc",
      pageSize: 100,
      fields: "files(id,name,createdTime,webViewLink,appProperties)"
    });
    res.json({
      albums: (result.data.files || []).map((file) => ({
        id: file.id,
        client: file.appProperties?.client || "",
        event: file.appProperties?.event || file.name,
        date: file.appProperties?.eventDate || "",
        status: "progress",
        photoCount: 0,
        code: file.id.slice(0, 10).toUpperCase(),
        folderUrl: file.webViewLink || null
      }))
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/albums", requireOwner, async (req, res, next) => {
  try {
    if (!requireGoogle(res)) return;
    const client = normalizeText(req.body?.client, "Numele clientului", 120);
    const event = normalizeText(req.body?.event, "Numele evenimentului", 120);
    const date = typeof req.body?.date === "string" ? req.body.date : "";
    const parsedDate = date ? new Date(`${date}T00:00:00.000Z`) : null;
    if (
      date &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(parsedDate?.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date)
    ) {
      return res.status(400).json({ error: "Data evenimentului nu este validă." });
    }

    const { drive } = await loadDriveAuth();
    const rootId = await ensureRootFolder(drive);
    const folder = await drive.files.create({
      requestBody: {
        name: `${client} — ${event}`.slice(0, 240),
        mimeType: "application/vnd.google-apps.folder",
        parents: [rootId],
        appProperties: {
          isPhotoArchiveAlbum: "true",
          client,
          event,
          eventDate: date
        }
      },
      fields: "id,name,createdTime,webViewLink,appProperties"
    });
    res.status(201).json({
      album: {
        id: folder.data.id,
        client,
        event,
        date,
        status: "progress",
        photoCount: 0,
        code: folder.data.id.slice(0, 10).toUpperCase(),
        folderUrl: folder.data.webViewLink || null
      }
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/albums/:albumId/photos", requireOwner, async (req, res, next) => {
  try {
    if (!requireGoogle(res)) return;
    const { drive } = await loadDriveAuth();
    await findAlbum(drive, req.params.albumId);
    const result = await drive.files.list({
      q: `'${req.params.albumId}' in parents and trashed = false`,
      orderBy: "createdTime desc",
      pageSize: 1000,
      fields: "files(id,name,mimeType,size,createdTime,webViewLink,thumbnailLink)"
    });
    res.json({
      photos: (result.data.files || []).map((file) => ({
        id: file.id,
        name: file.name,
        mimeType: file.mimeType,
        size: file.size || null,
        createdTime: file.createdTime,
        thumbnailUrl: file.thumbnailLink || null,
        driveUrl: file.webViewLink || null
      }))
    });
  } catch (error) {
    next(error);
  }
});

app.post(
  "/api/albums/:albumId/photos",
  requireOwner,
  uploadMiddleware.array("photos", uploadLimitFiles),
  async (req, res, next) => {
    const files = req.files || [];
    try {
      if (!requireGoogle(res)) return;
      const { drive } = await loadDriveAuth();
      await findAlbum(drive, req.params.albumId);
      const uploaded = [];
      const failures = [];
      for (const file of files) {
        try {
          const name = path.basename(file.originalname).replace(/[\u0000-\u001f\u007f]/g, "").trim();
          if (!name || Buffer.byteLength(name, "utf8") > 240) {
            failures.push({ name: file.originalname, error: "Numele fișierului este invalid." });
            continue;
          }
          const result = await drive.files.create({
            requestBody: {
              name,
              parents: [req.params.albumId]
            },
            media: {
              mimeType: file.mimetype,
              body: createReadStream(file.path)
            },
            fields: "id,name,mimeType,size,createdTime,webViewLink"
          });
          uploaded.push({
            id: result.data.id,
            name: result.data.name,
            mimeType: result.data.mimeType,
            size: result.data.size || null,
            createdTime: result.data.createdTime,
            driveUrl: result.data.webViewLink || null
          });
        } catch (error) {
          console.error("Google Drive photo upload failed:", error.message);
          failures.push({ name: file.originalname, error: "Această fotografie nu a putut fi încărcată." });
        }
      }
      res.status(failures.length ? 207 : 201).json({ photos: uploaded, failures });
    } catch (error) {
      next(error);
    } finally {
      await Promise.all(files.map((file) =>
        unlink(file.path).catch((error) => {
          if (error.code !== "ENOENT") {
            console.error("Temporary upload cleanup failed:", error.message);
          }
        })
      ));
    }
  }
);

app.use((_req, res) => res.status(404).json({ error: "Resursa nu a fost găsită." }));
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error("Request failed:", error.message);
  const message = status >= 500
    ? "Operația nu a putut fi finalizată. Verifică setările sau încearcă din nou."
    : error.message;
  res.status(status).json({ error: message });
});

await mkdir(dataPath, { recursive: true, mode: 0o700 });
await mkdir(uploadPath, { recursive: true, mode: 0o700 });
await chmod(dataPath, 0o700);
await chmod(uploadPath, 0o700);
app.listen(port, host, () => {
  console.log(`Arhivă foto API listening at ${apiOrigin.origin}`);
  if (!ownerAuthConfigured) {
    console.warn("Owner login is disabled until APP_PASSWORD and SESSION_SECRET are configured.");
  }
  if (!googleConfigured) {
    console.warn("Google Drive is disabled until OAuth credentials and token encryption key are configured.");
  }
});
