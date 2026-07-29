import { lookupWord } from "../services/lookupService.js";
import { log, safeErr } from "../lib/log.js";

export default function register(bot) {
  bot.command("lookup", async (ctx) => {
    const text = ctx.match || "";

    try {
      if (!String(text).trim()) {
        return ctx.reply("Использование: /lookup Haus");
      }

      await ctx.reply("Ищу в de.wiktionary.org...");
      const result = await lookupWord(text, ctx.from?.id);
      await ctx.reply(result.userMessage, {
        disable_web_page_preview: true,
      });
    } catch (err) {
      log.error("lookup command failed", {
        err: safeErr(err),
      });
      await ctx.reply("Не удалось выполнить поиск. Попробуйте позже.");
    }
  });
}
