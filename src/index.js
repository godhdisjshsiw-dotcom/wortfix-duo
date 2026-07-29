import "dotenv/config";
import { run } from "@grammyjs/runner";
import { cfg, runtimeEnvHealth } from "./lib/config.js";
import { ensureIndexes, closeDb } from "./lib/db.js";
import { log, safeErr } from "./lib/log.js";

process.on("unhandledRejection", (reason) => {
  log.error("unhandled rejection", { err: safeErr(reason) });
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  log.error("uncaught exception", { err: safeErr(err) });
  process.exit(1);
});

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isConflict(err) {
  const text = safeErr(err);
  return String(text).includes("409") || /terminated by other getUpdates request/i.test(text);
}

async function boot() {
  log.info("boot start", runtimeEnvHealth());

  if (!cfg.TELEGRAM_BOT_TOKEN) {
    console.error("TELEGRAM_BOT_TOKEN is required. Add it in the Config tab or .env and redeploy.");
    process.exit(1);
  }

  if (cfg.ALLOWED_USER_IDS.length !== 2) {
    console.error("ALLOWED_USER_IDS must contain exactly two Telegram user IDs, comma-separated. Example: 111111111,222222222");
    process.exit(1);
  }

  try {
    const { createBot } = await import("./bot.js");
    const { registerCommands } = await import("./commands/loader.js");
    const { registerLookupTextHandler } = await import("./features/lookupText.js");

    await ensureIndexes();

    const bot = createBot(cfg.TELEGRAM_BOT_TOKEN);
    await bot.init();

    await registerCommands(bot);
    registerLookupTextHandler(bot);

    try {
      await bot.api.setMyCommands([
        { command: "start", description: "Описание и пример ввода" },
        { command: "help", description: "Справка по возможностям" },
        { command: "lookup", description: "Найти одно немецкое слово" },
        { command: "source", description: "Источник данных" },
      ]);
    } catch (err) {
      log.warn("set commands failed", { err: safeErr(err) });
    }

    let runner = null;
    let stopping = false;
    let backoffMs = 2000;

    const stop = async (signal) => {
      if (stopping) return;
      stopping = true;
      log.info("shutdown start", { signal });
      try {
        if (runner) await runner.stop();
      } catch (err) {
        log.warn("runner stop failed", { err: safeErr(err) });
      }
      await closeDb();
      process.exit(0);
    };

    process.once("SIGINT", () => void stop("SIGINT"));
    process.once("SIGTERM", () => void stop("SIGTERM"));

    setInterval(() => {
      const m = process.memoryUsage();
      log.info("memory", {
        rssMB: Math.round(m.rss / 1e6),
        heapUsedMB: Math.round(m.heapUsed / 1e6),
      });
    }, 60_000).unref();

    while (!stopping) {
      try {
        log.info("polling prepare", { dropPendingUpdates: true });
        await bot.api.deleteWebhook({ drop_pending_updates: true });

        log.info("polling started", { platform: "telegram" });
        runner = run(bot);
        await runner.task();

        if (!stopping) {
          log.warn("polling stopped unexpectedly");
        }
      } catch (err) {
        const conflict = isConflict(err);
        log.warn("polling failure", {
          conflict,
          backoffMs,
          err: safeErr(err),
        });

        if (runner) {
          try {
            await runner.stop();
          } catch (stopErr) {
            log.warn("runner cleanup failed", { err: safeErr(stopErr) });
          }
          runner = null;
        }

        await sleep(backoffMs);
        backoffMs = Math.min(20_000, conflict ? backoffMs + 3000 : backoffMs * 2);
      }
    }
  } catch (err) {
    log.error("boot error", {
      code: err?.code || "unknown",
      err: safeErr(err),
    });

    if (err?.code === "ERR_MODULE_NOT_FOUND") {
      console.error("Check that all ESM imports include .js extensions and all referenced files exist under src/.");
    }

    process.exit(1);
  }
}

boot();
