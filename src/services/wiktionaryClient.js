import { cfg } from "../lib/config.js";
import { log, safeErr } from "../lib/log.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readJson(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { error: "NON_JSON_RESPONSE", raw: text.slice(0, 300) };
  }
}

export async function fetchWiktionaryPage(word) {
  const encoded = encodeURIComponent(word);
  const url = `https://de.wiktionary.org/w/api.php?action=parse&page=${encoded}&prop=text|revid&format=json&formatversion=2&redirects=1`;
  const retries = Math.max(0, Number(cfg.WIKTIONARY_RETRIES || 0));

  for (let attempt = 1; attempt <= retries + 1; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), cfg.WIKTIONARY_TIMEOUT_MS);

    try {
      log.info("wiktionary call start", {
        feature: "lookup",
        attempt,
        wordLength: String(word || "").length,
      });

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "User-Agent": "WortFixDuoBot/1.0 (Telegram bot; de.wiktionary.org lookup)",
          "Accept": "application/json",
        },
        signal: controller.signal,
      });

      const json = await readJson(response);

      if (!response.ok) {
        const message = json?.error?.info || json?.error || `HTTP_${response.status}`;
        throw new Error(String(message));
      }

      if (json?.error) {
        const code = json.error?.code || json.error;
        if (code === "missingtitle") {
          return {
            found: false,
            sourceUrl: `https://de.wiktionary.org/wiki/${encoded}`,
            revisionId: null,
            html: "",
          };
        }
        throw new Error(json.error?.info || code);
      }

      const html = json?.parse?.text || "";
      const revisionId = json?.parse?.revid || null;

      log.info("wiktionary call success", {
        feature: "lookup",
        attempt,
        revisionId: revisionId || "none",
      });

      return {
        found: Boolean(html),
        sourceUrl: `https://de.wiktionary.org/wiki/${encoded}`,
        revisionId,
        html,
      };
    } catch (err) {
      const message = safeErr(err);
      log.warn("wiktionary call failure", {
        feature: "lookup",
        attempt,
        err: message,
      });

      if (attempt > retries) throw err;
      await sleep(300 * attempt);
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error("WIKTIONARY_UNAVAILABLE");
}
