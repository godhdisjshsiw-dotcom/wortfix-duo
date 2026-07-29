const WORD_RE = /^[A-Za-zÄÖÜäöüẞß][A-Za-zÄÖÜäöüẞß-]{0,79}$/u;

export function normalizeWord(input) {
  return String(input || "")
    .trim()
    .replace(/^\/+lookup\s+/i, "")
    .trim();
}

export function validateOneGermanWord(input) {
  const word = normalizeWord(input);

  if (!word) {
    return {
      ok: false,
      word: "",
      reason: "Отправьте одно немецкое слово, например: Haus",
    };
  }

  if (word.startsWith("/")) {
    return {
      ok: false,
      word,
      reason: "Команды не являются словами. Для поиска используйте /lookup Haus или просто Haus.",
    };
  }

  if (/https?:\/\//i.test(word) || word.includes(".")) {
    return {
      ok: false,
      word,
      reason: "Ссылки не поддерживаются. Отправьте только одно немецкое слово.",
    };
  }

  if (/\s/.test(word)) {
    return {
      ok: false,
      word,
      reason: "Нужно ровно одно слово без пробелов.",
    };
  }

  if (!WORD_RE.test(word)) {
    return {
      ok: false,
      word,
      reason: "Слово должно содержать только немецкие буквы и, при необходимости, дефис.",
    };
  }

  return {
    ok: true,
    word,
    wordNormalized: word.toLocaleLowerCase("de-DE"),
  };
}
