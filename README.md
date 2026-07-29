# WortFix Duo

Private Telegram dictionary bot for two users. Send one German word and the bot looks it up in de.wiktionary.org.

## Features

- Access restricted to exactly two Telegram user IDs.
- One-word German input validation.
- Wiktionary lookup with timeout and retry.
- Nouns: article and plural forms.
- Verbs: Präteritum and Partizip II.
- Prepositions: antonyms when present in Wiktionary.
- Compact Russian interface.
- Optional MongoDB cache and lookup audit logs.
- Long polling with webhook cleanup and retry on Telegram conflicts.

## Architecture

- src/index.js: boot, env validation, grammY runner, graceful shutdown.
- src/bot.js: grammY bot creation and authorization middleware.
- src/commands: public command modules.
- src/features/lookupText.js: non-command text lookup handler.
- src/services/wiktionaryClient.js: de.wiktionary.org API client.
- src/services/wiktionaryParser.js: HTML parser for German sections.
- src/services/cacheRepository.js: MongoDB and in-memory cache.
- src/lib/config.js: environment configuration.
- src/lib/db.js: shared MongoDB connection and indexes.
- src/lib/log.js: production-safe logs and safe error extraction.

## Requirements

- Node.js 18 or newer.
- Telegram bot token from BotFather.
- Two Telegram user IDs for access control.
- MongoDB is optional but recommended.

## Environment

Copy .env.sample to .env.

TELEGRAM_BOT_TOKEN
Required. Telegram token. Never commit it.

ALLOWED_USER_IDS
Required. Exactly two IDs separated by commas.
Example: 111111111,222222222

MONGODB_URI
Optional. Enables persistent cache and logs.

CACHE_TTL_DAYS
Optional. Default: 14.

WIKTIONARY_TIMEOUT_MS
Optional. Default: 12000.

WIKTIONARY_RETRIES
Optional. Default: 2.

LOOKUP_GLOBAL_CONCURRENCY
Optional. Default: 2.

## Install and run

npm install
npm run dev

For production:

npm run build
npm start

## Commands

/start
Expected output: welcome message and example input.

/help
Expected output: supported parts of speech and commands.

/lookup Haus
Expected output: noun block with article and plural when found.

/source
Expected output: source note for de.wiktionary.org.

You can also send a bare word such as Haus, gehen, or vor.

## Integrations

Wiktionary API:
https://de.wiktionary.org/w/api.php?action=parse

The bot sends a descriptive User-Agent, uses AbortController timeout, retries temporary failures, and logs failures without secrets.

Telegram:
grammY plus @grammyjs/runner long polling. On startup, the bot deletes any webhook with drop_pending_updates to avoid deployment conflicts.

## Database

MongoDB is optional. Without MONGODB_URI, the bot uses a bounded in-memory cache for the current process.

Collections:

wordcache
Cached parsed lookup results. Uses an application index on wordNormalized and language plus expiresAt.

lookuplogs
Lookup audit rows for troubleshooting.

No _id index is created manually.

## Troubleshooting

If the bot exits at boot, check:

1) TELEGRAM_BOT_TOKEN is set.
2) ALLOWED_USER_IDS contains exactly two numeric Telegram IDs.
3) Dependencies were installed with npm install or npm run build.

If Telegram reports a 409 conflict, the bot backs off and retries automatically. This can happen during overlapping deployments.

If a word returns incomplete data, verify the de.wiktionary.org page. The parser only reports forms that are present and parseable.

## Extending

Add new commands as files in src/commands and export a default register(bot) function. The loader registers command modules automatically. Update /help and DOCS.md when adding public commands.
