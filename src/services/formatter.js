function joinForms(forms) {
  return Array.isArray(forms) && forms.length > 0 ? forms.join(", ") : "не найдено в Викисловаре";
}

function nounBlock(data) {
  return [
    "Часть речи: существительное",
    `Артикль: ${data.article || "не найден в Викисловаре"}`,
    `Множественное число: ${joinForms(data.pluralForms)}`,
  ].join("\n");
}

function verbBlock(data) {
  return [
    "Часть речи: глагол",
    `Präteritum: ${joinForms(data.praeteritumForms)}`,
    `Partizip II: ${joinForms(data.partizipIIForms)}`,
  ].join("\n");
}

function prepositionBlock(data) {
  return [
    "Часть речи: предлог",
    `Антоним: ${joinForms(data.antonyms)}`,
  ].join("\n");
}

export function formatLookupResult(result, { cacheHit = false } = {}) {
  if (!result) {
    return "Слово не найдено в Викисловаре.";
  }

  if (result.parseStatus === "missing") {
    return `Слово “${result.word}” не найдено в Викисловаре.`;
  }

  const blocks = [];

  for (const data of result.nounData || []) blocks.push(nounBlock(data));
  for (const data of result.verbData || []) blocks.push(verbBlock(data));
  for (const data of result.prepositionData || []) blocks.push(prepositionBlock(data));

  if (blocks.length === 0) {
    const unsupported = result.unsupportedParts?.length
      ? ` Найденные неподдерживаемые разделы: ${result.unsupportedParts.join(", ")}.`
      : "";
    return [
      `Слово “${result.word}” найдено, но это не существительное, глагол или предлог.${unsupported}`,
      "Источник: de.wiktionary.org",
      result.sourceUrl || "",
    ].filter(Boolean).join("\n");
  }

  return [
    `Слово: ${result.word}`,
    "",
    blocks.join("\n\n"),
    "",
    `Источник: de.wiktionary.org${cacheHit ? " (кэш)" : ""}`,
    result.sourceUrl || "",
  ].filter((line) => line !== null && line !== undefined).join("\n");
}
