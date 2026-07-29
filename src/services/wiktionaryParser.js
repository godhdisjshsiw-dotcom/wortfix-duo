import * as cheerio from "cheerio";

function clean(text) {
  return String(text || "")
    .replace(/\[[0-9]+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function unique(values) {
  return [...new Set(values.map(clean).filter(Boolean))];
}

function splitForms(text) {
  return unique(
    String(text || "")
      .replace(/\([^)]*\)/g, " ")
      .split(/[,;\/]| oder | und /i)
      .map((v) => v.replace(/^\W+|\W+$/g, ""))
      .filter((v) => /^[A-Za-zÄÖÜäöüẞß-]+$/u.test(v))
  );
}

function sectionText($, elements) {
  return clean(elements.map((el) => $(el).text()).get().join("\n"));
}

function collectGermanSections($) {
  const headings = $("h2, h3, h4").toArray();
  const germanRanges = [];

  for (let i = 0; i < headings.length; i += 1) {
    const heading = $(headings[i]);
    if (headings[i].tagName?.toLowerCase() !== "h2") continue;

    const text = clean(heading.text());
    if (!/Deutsch/i.test(text)) continue;

    const start = headings[i];
    let end = null;
    for (let j = i + 1; j < headings.length; j += 1) {
      if (headings[j].tagName?.toLowerCase() === "h2") {
        end = headings[j];
        break;
      }
    }
    germanRanges.push({ start, end });
  }

  return germanRanges;
}

function elementsBetween($, start, end) {
  const out = [];
  let node = $(start).next();

  while (node.length) {
    const current = node.get(0);
    if (end && current === end) break;
    out.push(current);
    node = node.next();
  }

  return out;
}

function collectSubsections($, range) {
  const elements = elementsBetween($, range.start, range.end);
  const out = [];

  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i];
    const tag = el.tagName?.toLowerCase();
    if (tag !== "h3" && tag !== "h4") continue;

    const title = clean($(el).text());
    const body = [];

    for (let j = i + 1; j < elements.length; j += 1) {
      const next = elements[j];
      const nextTag = next.tagName?.toLowerCase();
      if (nextTag === "h3" || nextTag === "h4") break;
      body.push(next);
    }

    out.push({ title, body, text: sectionText($, $(body)) });
  }

  return out;
}

function tableRows($, body) {
  const rows = [];
  $(body)
    .find("tr")
    .each((_, tr) => {
      const cells = $(tr)
        .find("th, td")
        .map((__, cell) => clean($(cell).text()))
        .get()
        .filter(Boolean);
      if (cells.length > 0) rows.push(cells);
    });
  return rows;
}

function detectArticle(title, text) {
  const combined = `${title}\n${text}`;
  const direct = combined.match(/\b(der|die|das)\b/i)?.[1]?.toLowerCase();
  if (direct) return direct;

  if (/\bm\b|maskulin|männlich/i.test(title) || /Genus\s+maskulin/i.test(combined)) return "der";
  if (/\bf\b|feminin|weiblich/i.test(title) || /Genus\s+feminin/i.test(combined)) return "die";
  if (/\bn\b|neutral|sächlich/i.test(title) || /Genus\s+neutral/i.test(combined)) return "das";

  return "";
}

function parseNoun($, subsection) {
  const rows = tableRows($, subsection.body);
  const pluralForms = [];

  for (const row of rows) {
    const label = row[0] || "";
    if (/Plural/i.test(label) || /Nominativ\s+Plural/i.test(row.join(" "))) {
      pluralForms.push(...row.slice(1).flatMap(splitForms));
    }
  }

  const text = subsection.text;
  const regexes = [
    /Nominativ\s+Plural\s+([A-Za-zÄÖÜäöüẞß,;\/ -]+)/i,
    /Plural\s+([A-Za-zÄÖÜäöüẞß,;\/ -]+)/i,
  ];

  for (const re of regexes) {
    const found = text.match(re)?.[1] || "";
    pluralForms.push(...splitForms(found));
  }

  return {
    article: detectArticle(subsection.title, text),
    pluralForms: unique(pluralForms),
  };
}

function parseVerb($, subsection) {
  const rows = tableRows($, subsection.body);
  const praeteritumForms = [];
  const partizipIIForms = [];

  for (const row of rows) {
    const label = row[0] || "";
    const rowText = row.join(" ");
    if (/Präteritum/i.test(label) || /Präteritum/i.test(rowText)) {
      praeteritumForms.push(...row.slice(1).flatMap(splitForms));
    }
    if (/Partizip\s*II/i.test(label) || /Partizip\s*II/i.test(rowText)) {
      partizipIIForms.push(...row.slice(1).flatMap(splitForms));
    }
  }

  const text = subsection.text;
  const praet = text.match(/Präteritum\s+([A-Za-zÄÖÜäöüẞß,;\/ -]+)/i)?.[1] || "";
  const part = text.match(/Partizip\s*II\s+([A-Za-zÄÖÜäöüẞß,;\/ -]+)/i)?.[1] || "";

  praeteritumForms.push(...splitForms(praet));
  partizipIIForms.push(...splitForms(part));

  return {
    praeteritumForms: unique(praeteritumForms),
    partizipIIForms: unique(partizipIIForms),
  };
}

function parsePreposition($, subsection) {
  const antonyms = [];
  const body = $(subsection.body);

  body.find("p, li").each((_, el) => {
    const text = clean($(el).text());
    if (/Gegenwörter|Antonyme/i.test(text)) {
      antonyms.push(...splitForms(text.replace(/.*?(Gegenwörter|Antonyme)\s*:?/i, "")));
      $(el)
        .find("a")
        .each((__, a) => antonyms.push(clean($(a).text())));
    }
  });

  body.find("span.mw-headline").each((_, span) => {
    const title = clean($(span).text());
    if (!/Gegenwörter|Antonyme/i.test(title)) return;

    let node = $(span).closest("h4, h5").next();
    while (node.length && !/^h[3-5]$/i.test(node.get(0)?.tagName || "")) {
      node.find("a").each((__, a) => antonyms.push(clean($(a).text())));
      antonyms.push(...splitForms(node.text()));
      node = node.next();
    }
  });

  const textMatch = subsection.text.match(/(?:Gegenwörter|Antonyme)\s*:?\s*([A-Za-zÄÖÜäöüẞß,;\/ -]+)/i)?.[1] || "";
  antonyms.push(...splitForms(textMatch));

  return {
    antonyms: unique(antonyms).filter((v) => !/Gegenwörter|Antonyme/i.test(v)),
  };
}

export function parseWiktionaryHtml({ word, wordNormalized, html, sourceUrl }) {
  const $ = cheerio.load(html || "");
  const germanSections = collectGermanSections($);
  const partsOfSpeech = [];
  const unsupportedParts = [];
  const nounData = [];
  const verbData = [];
  const prepositionData = [];

  for (const range of germanSections) {
    const subsections = collectSubsections($, range);

    for (const subsection of subsections) {
      const title = subsection.title;
      if (/Substantiv/i.test(title)) {
        partsOfSpeech.push("noun");
        nounData.push(parseNoun($, subsection));
      } else if (/\bVerb\b/i.test(title)) {
        partsOfSpeech.push("verb");
        verbData.push(parseVerb($, subsection));
      } else if (/Präposition/i.test(title)) {
        partsOfSpeech.push("preposition");
        prepositionData.push(parsePreposition($, subsection));
      } else if (/(Adjektiv|Adverb|Pronomen|Konjunktion|Interjektion|Artikel|Numerale)/i.test(title)) {
        unsupportedParts.push(title.replace(/\s*\([^)]*\)/g, ""));
      }
    }
  }

  const supported = unique(partsOfSpeech);

  return {
    word,
    wordNormalized,
    sourceUrl,
    partsOfSpeech: supported,
    nounData,
    verbData,
    prepositionData,
    unsupportedParts: unique(unsupportedParts),
    parseStatus: supported.length > 0 ? "supported" : germanSections.length > 0 ? "unsupported" : "not_german_section",
  };
}
