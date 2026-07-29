# WortFix Duo

WortFix Duo is a private Telegram bot for two allowed users. It accepts one German word, reads data from de.wiktionary.org, detects supported parts of speech, and returns only the requested grammar information.

Supported results:

1) Noun: article and plural forms.
2) Verb: Präteritum and Partizip II.
3) Preposition: antonyms when Wiktionary lists them.

The bot never invents missing forms. If Wiktionary does not expose a value in a parseable way, the bot says that the value was not found.

## Commands

/start
Shows a short welcome message, explains the purpose of the bot, and gives an example.
Usage: /start

/help
Shows supported parts of speech and all public commands.
Usage: /help

/lookup
Looks up one German word in de.wiktionary.org.
Usage: /lookup Haus
Required argument: one German word without spaces or links.

/source
Shows the data source and notes about possible incomplete Wiktionary data.
Usage: /source

Plain text lookup is also supported. Send one word, for example Haus or gehen.

## Environment variables

TELEGRAM_BOT_TOKEN
Required. Telegram bot token from BotFather.

ALLOWED_USER_IDS
Required. Exactly two Telegram user IDs, comma-separated. Example: 111111111,222222222.

MONGODB_URI
Optional. Enables persistent word cache and lookup logs. If missing, the bot still runs with a bounded in-memory cache.

CACHE_TTL_DAYS
Optional. Cache lifetime in days. Default: 14.

WIKTIONARY_TIMEOUT_MS
Optional. HTTP timeout for Wiktionary requests. Default: 12000.

WIKTIONARY_RETRIES
Optional. Retry count for temporary Wiktionary failures. Default: 2.

LOOKUP_GLOBAL_CONCURRENCY
Optional. Maximum simultaneous lookups. Default: 2.

## Database

If MONGODB_URI is set, the bot uses these collections:

wordcache
Stores parsed Wiktionary lookup results with wordNormalized, language, source, fetchedAt, expiresAt, partsOfSpeech, nounData, verbData, prepositionData, unsupportedParts, sourceUrl, parseStatus, createdAt, and updatedAt.

Indexes:

1) { wordNormalized: 1, language: 1 } unique.
2) { expiresAt: 1 }.

lookuplogs
Stores lookup audit rows with telegramUserId, wordNormalized, resultType, cacheHit, status, errorCode, and createdAt.

Indexes:

1) { createdAt: -1 }.
2) { telegramUserId: 1, createdAt: -1 }.

The bot never creates or modifies an _id index.

## Setup and run

1) Install dependencies:
npm install

2) Copy .env.sample to .env and fill TELEGRAM_BOT_TOKEN and ALLOWED_USER_IDS.

3) Start locally:
npm run dev

4) Production start:
npm start

## Deployment

Deploy as one Node.js service. Set TELEGRAM_BOT_TOKEN and ALLOWED_USER_IDS in the environment. MONGODB_URI is recommended but optional.

The bot uses long polling and clears Telegram webhooks before polling to avoid getUpdates conflicts during redeploys.
