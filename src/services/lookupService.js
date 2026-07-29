import { logLookup, getCachedWord, saveCachedWord } from "./cacheRepository.js";
import { validateOneGermanWord } from "./inputValidator.js";
import { fetchWiktionaryPage } from "./wiktionaryClient.js";
import { parseWiktionaryHtml } from "./wiktionaryParser.js";
import { formatLookupResult } from "./formatter.js";
import { log, safeErr } from "../lib/log.js";

export async function lookupWord(input, telegramUserId) {
  const validation = validateOneGermanWord(input);
  if (!validation.ok) {
    return {
      ok: false,
      userMessage: validation.reason,
      status: "invalid_input",
    };
  }

  const { word, wordNormalized } = validation;
  const cached = await getCachedWord(wordNormalized);

  if (cached.value) {
    await logLookup({
      telegramUserId,
      wordNormalized,
      resultType: cached.value.parseStatus,
      cacheHit: true,
      status: "ok",
    });

    return {
      ok: true,
      userMessage: formatLookupResult(cached.value, { cacheHit: true }),
      status: "ok",
      cacheHit: true,
    };
  }

  try {
    const page = await fetchWiktionaryPage(word);

    if (!page.found) {
      const result = {
        word,
        wordNormalized,
        sourceUrl: page.sourceUrl,
        partsOfSpeech: [],
        nounData: [],
        verbData: [],
        prepositionData: [],
        unsupportedParts: [],
        parseStatus: "missing",
      };

      await saveCachedWord(result, 1);
      await logLookup({
        telegramUserId,
        wordNormalized,
        resultType: "missing",
        cacheHit: false,
        status: "not_found",
      });

      return {
        ok: true,
        userMessage: formatLookupResult(result),
        status: "not_found",
        cacheHit: false,
      };
    }

    const parsed = parseWiktionaryHtml({
      word,
      wordNormalized,
      html: page.html,
      sourceUrl: page.sourceUrl,
    });

    await saveCachedWord(parsed);
    await logLookup({
      telegramUserId,
      wordNormalized,
      resultType: parsed.parseStatus,
      cacheHit: false,
      status: "ok",
    });

    return {
      ok: true,
      userMessage: formatLookupResult(parsed),
      status: "ok",
      cacheHit: false,
    };
  } catch (err) {
    const message = safeErr(err);
    log.error("lookup failed", {
      feature: "wiktionary_lookup",
      wordLength: word.length,
      err: message,
    });

    await logLookup({
      telegramUserId,
      wordNormalized,
      resultType: "error",
      cacheHit: false,
      status: "error",
      errorCode: message.slice(0, 120),
    });

    return {
      ok: false,
      userMessage: "Викисловарь временно недоступен или страница изменила формат. Попробуйте позже.",
      status: "error",
    };
  }
}
