const fs = require("fs");
const path = require("path");

function getStorePath() {
  if (process.env.VERCEL) {
    return "/tmp/pxtrk-store.json";
  }
  return path.join(process.cwd(), ".data", "store.json");
}

function readStore() {
  const filePath = getStorePath();
  try {
    if (!fs.existsSync(filePath)) return { campaigns: [] };
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return { campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [] };
  } catch {
    return { campaigns: [] };
  }
}

function writeStore(store) {
  const filePath = getStorePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), "utf8");
}

async function getCampaign(id) {
  const store = readStore();
  return store.campaigns.find((c) => c.id === id) || null;
}

async function listCampaigns() {
  const store = readStore();
  return [...store.campaigns].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

async function createCampaign(campaign) {
  const store = readStore();
  store.campaigns.unshift(campaign);
  writeStore(store);
  return campaign;
}

async function deleteCampaign(id) {
  const store = readStore();
  const before = store.campaigns.length;
  store.campaigns = store.campaigns.filter((c) => c.id !== id);
  if (store.campaigns.length === before) return false;
  writeStore(store);
  return true;
}

async function deleteCampaigns(ids) {
  const uniqueIds = [
    ...new Set((ids || []).filter((id) => typeof id === "string" && id.trim())),
  ];
  if (uniqueIds.length === 0) return 0;

  const store = readStore();
  const idSet = new Set(uniqueIds);
  const before = store.campaigns.length;
  store.campaigns = store.campaigns.filter((c) => !idSet.has(c.id));
  const deletedCount = before - store.campaigns.length;
  if (deletedCount > 0) {
    writeStore(store);
  }
  return deletedCount;
}

async function recordOpen(id, event) {
  const store = readStore();
  const campaign = store.campaigns.find((c) => c.id === id);
  if (!campaign) return;
  campaign.opens.unshift(event);
  campaign.lastOpenedAt = event.timestamp;
  writeStore(store);
}

module.exports = {
  listCampaigns,
  getCampaign,
  createCampaign,
  deleteCampaign,
  deleteCampaigns,
  recordOpen,
};
