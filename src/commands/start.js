export default function register(bot) {
  bot.command("start", async (ctx) => {
    await ctx.reply([
      "WortFix Duo готов к работе.",
      "Отправьте одно немецкое слово, и я найду данные в de.wiktionary.org.",
      "",
      "Поддерживаю:",
      "существительное: артикль и множественное число",
      "глагол: Präteritum и Partizip II",
      "предлог: антоним",
      "",
      "Пример: Haus или /lookup gehen",
      "Доступ есть только у двух разрешённых Telegram ID.",
    ].join("\n"));
  });
}
