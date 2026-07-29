import { cfg } from "../lib/config.js";
import { log, safeErr } from "../lib/log.js";
import { lookupWord } from "../services/lookupService.js";

const perUserInFlight = new Set();
let globalInFlight = 0;
const lastLookupAt = new Map();

function userKey(ctx) {
  return String(ctx.from?.id || ctx.chat?.id || "unknown");
}

function isRateLimited(key) {
  const now = Date.now();
  const prev = lastLookupAt.get(key) || 0;
  lastLookupAt.set(key, now);
  return now - prev < 700;
}

export function registerLookupTextHandler(bot) {
  bot.on("message:text", async (ctx, next) => {
    const raw = ctx.message?.text || "";
    if (raw.startsWith("/")) return next();

    const key = userKey(ctx);

    if (isRateLimited(key)) {
      return ctx.reply("Слишком быстро. Подождите секунду и отправьте слово ещё раз.");
    }

    if (perUserInFlight.has(key)) {
      return ctx.reply("Я уже ищу ваше прошлое слово. Подождите немного.");
    }

    if (globalInFlight >= cfg.LOOKUP_GLOBAL_CONCURRENCY) {
      return ctx.reply("Сейчас бот занят. Попробуйте ещё раз через несколько секунд.");
    }

    perUserInFlight.add(key);
    globalInFlight += 1;

    try {
      await ctx.reply("Ищу в de.wiktionary.org...");
      const result = await lookupWord(raw, ctx.from?.id);
      await ctx.reply(result.userMessage, {
        disable_web_page_preview: true,
      });
    } catch (err) {
      log.error("text lookup handler failed", {
        err: safeErr(err),
      });
      await ctx.reply("Не удалось обработать слово. Попробуйте позже.");
    } finally {
      perUserInFlight.delete(key);
      globalInFlight = Math.max(0, globalInFlight - 1);
    }
  });
}
