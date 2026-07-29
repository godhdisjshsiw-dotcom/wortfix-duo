const allowedRaw = process.env.ALLOWED_USER_IDS || process.env.ALLOWEDUSERIDS || "";

function parseIds(raw) {
  return String(raw || "")
    .split(/[\s,;]+/)
    .map((id) => id.trim())
    .filter(Boolean);
}

function numberFromEnv(key, fallback) {
  const value = Number(process.env[key] || fallback);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const cfg = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "",
  MONGODB_URI: process.env.MONGODB_URI || process.env.MONGODBURI || "",
  ALLOWED_USER_IDS_RAW: allowedRaw,
  ALLOWED_USER_IDS: parseIds(allowedRaw),
  CACHE_TTL_DAYS: numberFromEnv("CACHE_TTL_DAYS", 14),
  WIKTIONARY_TIMEOUT_MS: numberFromEnv("WIKTIONARY_TIMEOUT_MS", 12000),
  WIKTIONARY_RETRIES: numberFromEnv("WIKTIONARY_RETRIES", 2),
  LOOKUP_GLOBAL_CONCURRENCY: numberFromEnv("LOOKUP_GLOBAL_CONCURRENCY", 2),
};

export function runtimeEnvHealth() {
  return {
    telegramTokenSet: Boolean(cfg.TELEGRAM_BOT_TOKEN),
    allowedUserIdsSet: cfg.ALLOWED_USER_IDS.length > 0,
    allowedUserIdsCount: cfg.ALLOWED_USER_IDS.length,
    mongoDbSet: Boolean(cfg.MONGODB_URI),
    cacheTtlDays: cfg.CACHE_TTL_DAYS,
    wiktionaryTimeoutMs: cfg.WIKTIONARY_TIMEOUT_MS,
  };
}
