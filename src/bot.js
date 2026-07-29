import { Bot } from "grammy";
import { cfg } from "./lib/config.js";
import { log, safeErr } from "./lib/log.js";

export function createBot(token) {
  const bot = new Bot(token);
  const allowed = new Set(cfg.ALLOWED_USER_IDS.map(String));

  bot.catch((err) => {
    log.error("telegram bot error", {
      err: safeErr(err.error || err),
      updateId: err.ctx?.update?.update_id || "unknown",
    });
  });

  bot.use(async (ctx, next) => {
    const fromId = ctx.from?.id ? String(ctx.from.id) : "";

    if (!fromId || !allowed.has(fromId)) {
      log.warn("unauthorized telegram user", {
        telegramUserId: fromId || "none",
      });

      if (ctx.chat?.type === "private") {
        await ctx.reply("Доступ закрыт. Этот бот работает только для двух разрешённых пользователей.");
      }
      return;
    }

    return next();
  });

  return bot;
}
