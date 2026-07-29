import { cfg } from "../lib/config.js";
import { getDb } from "../lib/db.js";
import { log, safeErr } from "../lib/log.js";

const memoryCache = new Map();
const MAX_MEMORY_CACHE = 500;

function now() {
  return new Date();
}

function expiresAtFromNow(days = cfg.CACHE_TTL_DAYS) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function memoryKey(wordNormalized) {
  return `de:${wordNormalized}`;
}

function trimMemoryCache() {
  while (memoryCache.size > MAX_MEMORY_CACHE) {
    const firstKey = memoryCache.keys().next().value;
    if (!firstKey) break;
    memoryCache.delete(firstKey);
  }
}

export async function getCachedWord(wordNormalized) {
  const key = memoryKey(wordNormalized);
  const mem = memoryCache.get(key);
  if (mem && mem.expiresAt > now()) {
    return { value: mem.value, cacheHit: true, cacheStore: "memory" };
  }
  if (mem) memoryCache.delete(key);

  const db = await getDb();
  if (!db) return { value: null, cacheHit: false, cacheStore: "none" };

  try {
    const doc = await db.collection("wordcache").findOne({
      wordNormalized,
      language: "de",
      expiresAt: { $gt: now() },
    });

    if (!doc) return { value: null, cacheHit: false, cacheStore: "mongo" };

    const value = {
      word: doc.word,
      wordNormalized: doc.wordNormalized,
      sourceUrl: doc.sourceUrl,
      partsOfSpeech: doc.partsOfSpeech || [],
      nounData: doc.nounData || null,
      verbData: doc.verbData || null,
      prepositionData: doc.prepositionData || null,
      parseStatus: doc.parseStatus || "unknown",
      unsupportedParts: doc.unsupportedParts || [],
    };

    memoryCache.set(key, { value, expiresAt: doc.expiresAt });
    trimMemoryCache();
    return { value, cacheHit: true, cacheStore: "mongo" };
  } catch (err) {
    log.error("db read failed", {
      collection: "wordcache",
      operation: "findOne",
      err: safeErr(err),
    });
    return { value: null, cacheHit: false, cacheStore: "error" };
  }
}

export async function saveCachedWord(result, ttlDays = cfg.CACHE_TTL_DAYS) {
  if (!result?.wordNormalized) return;

  const expiresAt = expiresAtFromNow(ttlDays);
  const key = memoryKey(result.wordNormalized);
  memoryCache.set(key, { value: result, expiresAt });
  trimMemoryCache();

  const db = await getDb();
  if (!db) return;

  const mutableFields = {
    word: result.word,
    language: "de",
    source: "de.wiktionary.org",
    fetchedAt: now(),
    expiresAt,
    partsOfSpeech: result.partsOfSpeech || [],
    nounData: result.nounData || null,
    verbData: result.verbData || null,
    prepositionData: result.prepositionData || null,
    unsupportedParts: result.unsupportedParts || [],
    sourceUrl: result.sourceUrl || "",
    parseStatus: result.parseStatus || "unknown",
  };

  delete mutableFields._id;
  delete mutableFields.createdAt;

  try {
    await db.collection("wordcache").updateOne(
      {
        wordNormalized: result.wordNormalized,
        language: "de",
      },
      {
        $setOnInsert: { createdAt: now() },
        $set: { ...mutableFields, updatedAt: now() },
      },
      { upsert: true }
    );
  } catch (err) {
    log.error("db write failed", {
      collection: "wordcache",
      operation: "updateOne",
      err: safeErr(err),
    });
  }
}

export async function logLookup({ telegramUserId, wordNormalized, resultType, cacheHit, status, errorCode = "" }) {
  const db = await getDb();
  if (!db) return;

  try {
    await db.collection("lookuplogs").insertOne({
      telegramUserId: String(telegramUserId || ""),
      wordNormalized: String(wordNormalized || ""),
      resultType: String(resultType || "unknown"),
      cacheHit: Boolean(cacheHit),
      status: String(status || "unknown"),
      errorCode: String(errorCode || ""),
      });
  } catch (err) {
    log.error("db write failed", {
      collection: "lookuplogs",
      operation: "insertOne",
      err: safeErr(err),
    });
  }
}
