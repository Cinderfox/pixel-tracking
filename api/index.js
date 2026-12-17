const crypto = require("crypto");
const path = require("path");
const express = require("express");
const {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_MS,
  verifyPassword,
  createSessionToken,
  isAuthenticated,
  requireAuth,
} = require("../lib/auth");
const {
  TRANSPARENT_PNG,
  buildPixelTag,
  injectTrackingPixel,
  parseClientInfo,
  parseDeviceInfo,
} = require("../lib/pixel");
const {
  listCampaigns,
  getCampaign,
  createCampaign,
  deleteCampaign,
  deleteCampaigns,
  recordOpen,
} = require("../lib/storage");

const app = express();

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "..", "public")));

function resolveOrigin(req) {
  const proto =
    req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  return `${proto}://${host}`;
}

function extractLocation(req) {
  const parts = [
    req.headers["x-vercel-ip-city"],
    req.headers["x-vercel-ip-country-region"],
    req.headers["x-vercel-ip-country"],
  ]
    .filter((v) => typeof v === "string" && v.trim().length > 0)
    .map((v) => {
      try {
        return decodeURIComponent(v);
      } catch {
        return v;
      }
    });
  return parts.length > 0 ? parts.join(", ") : "Unknown";
}

// Auth routes
app.get("/api/auth/status", (req, res) => {
  res.json({
    authenticated: isAuthenticated(req),
  });
});

app.post("/api/auth/login", (req, res) => {
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!verifyPassword(password)) {
    return res.status(401).json({ error: "Invalid password" });
  }

  const token = createSessionToken();
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_MS,
  });
  res.json({ ok: true });
});

app.post("/api/auth/logout", (_req, res) => {
  res.cookie(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  res.json({ ok: true });
});

// Campaign routes (password-protected)
app.get("/api/campaigns", requireAuth, async (_req, res) => {
  try {
    const campaigns = await listCampaigns();
    res.json({ campaigns });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to load campaigns" });
  }
});

app.post("/api/campaigns", requireAuth, async (req, res) => {
  try {
    const name = (req.body?.name || "").trim();
    const recipient = (req.body?.recipient || "").trim();
    const recipients = recipient
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const originalHtml = req.body?.html || "";

    if (!name) {
      return res.status(400).json({ error: "Campaign name is required" });
    }
    if (!originalHtml.trim()) {
      return res.status(400).json({ error: "Email HTML content is required" });
    }

    const id = crypto.randomBytes(6).toString("hex");
    const origin = resolveOrigin(req);
    const pixelUrl = `${origin}/api/t/${id}`;
    const pixelTag = buildPixelTag(pixelUrl);
    const trackedHtml = injectTrackingPixel(originalHtml, pixelUrl);

    const campaign = {
      id,
      name,
      recipient,
      recipients,
      originalHtml,
      trackedHtml,
      pixelUrl,
      pixelTag,
      createdAt: new Date().toISOString(),
      lastOpenedAt: null,
      opens: [],
    };

    await createCampaign(campaign);
    res.status(201).json({ campaign });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to create campaign" });
  }
});

app.get("/api/campaigns/:id", requireAuth, async (req, res) => {
  try {
    const campaign = await getCampaign(req.params.id);
    if (!campaign) {
      return res.status(404).json({ error: "Campaign not found" });
    }
    res.json({ campaign });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to load campaign" });
  }
});

app.post("/api/campaigns/bulk-delete", requireAuth, async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    if (ids.length === 0) {
      return res.status(400).json({ error: "No campaign IDs provided" });
    }
    const deletedCount = await deleteCampaigns(ids);
    res.json({ ok: true, deletedCount });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to delete campaigns" });
  }
});

app.delete("/api/campaigns/:id", requireAuth, async (req, res) => {
  try {
    const deleted = await deleteCampaign(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Campaign not found" });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to delete campaign" });
  }
});

// Public 1x1 tracking pixel endpoint
app.get("/api/t/:id", async (req, res) => {
  const id = req.params.id.replace(/\.(png|gif)$/i, "");
  const userAgent = req.headers["user-agent"] || "";
  const recipient =
    typeof req.query.r === "string" ? req.query.r.trim().slice(0, 200) : "";

  const event = {
    id: crypto.randomBytes(6).toString("hex"),
    timestamp: new Date().toISOString(),
    recipient,
    device: parseDeviceInfo(userAgent),
    client: parseClientInfo(userAgent),
    location: extractLocation(req),
    timezone: req.headers["x-vercel-ip-timezone"] || "",
  };

  try {
    await recordOpen(id, event);
  } catch {
    // Always return pixel even if storage fails
  }

  res.set({
    "Content-Type": "image/png",
    "Content-Length": String(TRANSPARENT_PNG.length),
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
    Pragma: "no-cache",
    Expires: "0",
  });
  res.status(200).send(TRANSPARENT_PNG);
});

module.exports = app;
