export default function register(bot) {
  bot.command("source", async (ctx) => {
    await ctx.reply([
      "Источник данных: de.wiktionary.org.",
      "Бот не выдумывает формы: если артикль, множественное число, Präteritum, Partizip II или антоним не найдены на странице, он прямо пишет, что данные не найдены.",
      "Страницы Викисловаря могут быть неполными или менять структуру, поэтому иногда результат может быть частичным.",
    ].join("\n"), {
      disable_web_page_preview: true,
    });
  });
}
