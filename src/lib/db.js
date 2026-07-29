import { MongoClient } from "mongodb";
import { cfg } from "./config.js";
import { log, safeErr } from "./log.js";

let client = null;
let db = null;
let indexesReady = false;

export async function getDb() {
  if (!cfg.MONGODB_URI) return null;
  if (db) return db;

  try {
    client = new MongoClient(cfg.MONGODB_URI, {
      maxPoolSize: 5,
      ignoreUndefined: true,
    });

    await client.connect();
    db = client.db();
    log.info("db connected", { mongoDbSet: true });
    return db;
  } catch (err) {
    log.error("db connect failed", {
      collection: "n/a",
      operation: "connect",
      err: safeErr(err),
    });
    client = null;
    db = null;
    return null;
  }
}

export async function ensureIndexes() {
  const database = await getDb();
  if (!database || indexesReady) return;

  try {
    await database.collection("wordcache").createIndex(
      { wordNormalized: 1, language: 1 },
      { unique: true }
    );
    await database.collection("wordcache").createIndex({ expiresAt: 1 });
    await database.collection("lookuplogs").createIndex({ createdAt: -1 });
    await database.collection("lookuplogs").createIndex({ telegramUserId: 1, createdAt: -1 });
    indexesReady = true;
  } catch (err) {
    log.error("db index failed", {
      collection: "wordcache/lookuplogs",
      operation: "createIndex",
      err: safeErr(err),
    });
  }
}

export async function closeDb() {
  if (!client) return;

  try {
    await client.close();
    log.info("db closed");
  } catch (err) {
    log.warn("db close failed", { err: safeErr(err) });
  } finally {
    client = null;
    db = null;
    indexesReady = false;
  }
}
