const { MongoClient } = require("mongodb");

const MONGO_URI =
  process.env.MONGO_URI ||
  "mongodb+srv://test1:xrT4XWocB2zg6KOx@vodafoneideapoc.aylt3s7.mongodb.net/pixel-tracker?retryWrites=true&w=majority&appName=VodafoneIdeaPoC";

const DB_NAME = "pixel-tracker";
const COLLECTION_NAME = "campaigns";

function getClient() {
  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(MONGO_URI, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
    });
    globalThis._mongoClientPromise = client.connect();
  }
  return globalThis._mongoClientPromise;
}

async function getCollection() {
  const client = await getClient();
  return client.db(DB_NAME).collection(COLLECTION_NAME);
}

function stripMongoId(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return rest;
}

async function getCampaign(id) {
  const col = await getCollection();
  const doc = await col.findOne({ id });
  return stripMongoId(doc);
}

async function listCampaigns() {
  const col = await getCollection();
  const docs = await col.find({}).sort({ createdAt: -1 }).toArray();
  return docs.map(stripMongoId);
}

async function createCampaign(campaign) {
  const col = await getCollection();
  await col.insertOne({ ...campaign });
  return campaign;
}

async function deleteCampaign(id) {
  const col = await getCollection();
  const res = await col.deleteOne({ id });
  return res.deletedCount > 0;
}

async function deleteCampaigns(ids) {
  const uniqueIds = [
    ...new Set((ids || []).filter((id) => typeof id === "string" && id.trim())),
  ];
  if (uniqueIds.length === 0) return 0;

  const col = await getCollection();
  const res = await col.deleteMany({ id: { $in: uniqueIds } });
  return res.deletedCount || 0;
}

async function recordOpen(id, event) {
  const col = await getCollection();
  await col.updateOne(
    { id },
    {
      $push: { opens: { $each: [event], $position: 0 } },
      $set: { lastOpenedAt: event.timestamp },
    }
  );
}

module.exports = {
  listCampaigns,
  getCampaign,
  createCampaign,
  deleteCampaign,
  deleteCampaigns,
  recordOpen,
};
