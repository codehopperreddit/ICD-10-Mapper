/**
 * Confidence scoring for text matches.
 *
 * BM25 finds good candidates, but its numbers only mean something relative to
 * each other, so they cannot say whether the best match is any good. Confidence
 * asks three questions about each candidate instead:
 *
 *  1. Coverage: how much of the query does the description account for?
 *  2. Precision: how much of the description did the query ask for? A code
 *     that adds details nobody mentioned ("... with diabetic cataract") is a
 *     weaker answer than one that doesn't.
 *  3. Lead: is it clearly better supported than the other candidates?
 *
 * The matched words come from FTS5's highlight(), so stemming and prefix
 * matching are exactly what the search itself used.
 */

/** Markers passed to highlight(). Control characters never occur in descriptions. */
export const MARK_START = "\u0001";
export const MARK_END = "\u0002";

/** One thing the user asked for; any alternative covers it. */
export interface Concept {
  /** Each alternative is a list of words that must all be present. */
  alts: string[][];
  /** Generic words ("disease") matter less than specific ones. */
  weight: number;
}

/** Share kept by a description that is almost entirely unasked-for detail. */
const PRECISION_FLOOR = 0.3;
/** Share of the score that depends on beating the other candidates. */
const LEAD_SHARE = 0.15;
/** Evidence gap over the next candidate that counts as a clear lead. */
const CLEAR_LEAD = 0.2;

/**
 * Description words that add no detail beyond the plain condition, so a query
 * that leaves them out loses nothing.
 */
const NEUTRAL_WORDS = new Set([
  "a", "an", "and", "as", "at", "by", "due", "for", "from", "in", "is", "of", "on", "or", "the",
  "to", "with",
  "unspecified", "specified", "nos", "nec", "not", "elsewhere", "classified",
  "disease", "diseases", "disorder", "disorders", "syndrome", "condition", "conditions",
  "uncomplicated", "essential", "primary", "mellitus", "initial", "encounter",
]);

interface Token {
  word: string;
  matched: boolean;
  /** Inside a "without ..." clause, i.e. something the code says is absent. */
  absent: boolean;
  /** In parentheses, which ICD-10-CM uses for words that don't affect the code. */
  optional: boolean;
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Split a highlighted description into words, noting which ones matched. */
function tokenize(marked: string): Token[] {
  const tokens: Token[] = [];
  let matched = false;
  let absent = false;
  let optional = false;
  for (const [part] of normalize(marked).matchAll(/[\p{L}\p{N}]+|[\u0001\u0002,;()]/gu)) {
    if (part === MARK_START) matched = true;
    else if (part === MARK_END) matched = false;
    else if (part === "(") optional = true;
    else if (part === ")") optional = false;
    else if (part === "," || part === ";") absent = false;
    else {
      if (part === "without") absent = true;
      else if (part === "with") absent = false;
      tokens.push({ word: part, matched, absent, optional });
    }
  }
  return tokens;
}

/**
 * How well a matched description word stands for a query word, in [0, 1].
 * Search matches on stems and prefixes, so "hepatitis" also finds
 * "hepatoblastoma": only a different ending counts as the same word.
 */
function wordCredit(asked: string, found: string): number {
  if (asked === found) return 1;
  let shared = 0;
  while (shared < asked.length && asked[shared] === found[shared]) shared++;
  if (shared < 3) return 0;
  return asked.length - shared <= 2 && found.length - shared <= 3 ? 0.95 : 0.5;
}

/** Coverage x precision for one description, in [0, 1]. */
function evidence(marked: string, concepts: Concept[], queryWords: string[]): number {
  // "with coma" must not be credited to a code that says "without coma".
  const negated = queryWords.some((w) => w === "without" || w === "no" || w === "not");
  const tokens = tokenize(marked).filter((t) => negated || !t.absent);

  // FTS5 says that a word matched, not which term it matched, so credit the
  // query word(s) closest to it.
  const credit = new Map<string, number>();
  let asked = 0;
  let extra = 0;
  for (const t of tokens) {
    if (!t.matched && !queryWords.includes(t.word)) {
      if (t.optional || NEUTRAL_WORDS.has(t.word)) continue;
      extra += t.word === "other" ? 0.5 : 1;
      continue;
    }
    const credits = queryWords.map((w) => wordCredit(w, t.word));
    const best = Math.max(...credits);
    asked += best;
    extra += 1 - best;
    if (best === 0) continue;
    queryWords.forEach((w, i) => {
      if (credits[i] === best) credit.set(w, Math.max(best, credit.get(w) ?? 0));
    });
  }
  if (asked === 0) return 0;

  let total = 0;
  let covered = 0;
  for (const c of concepts) {
    const scores = c.alts.map((alt) => {
      const credits = alt.map((w) => credit.get(w) ?? 0);
      const mean = credits.reduce((a, b) => a + b, 0) / alt.length;
      // Part of a phrase ("heart" of "heart failure") is weak support for it.
      return credits.includes(0) ? mean / 2 : mean;
    });
    total += c.weight;
    covered += c.weight * Math.max(...scores);
  }

  const precision = asked / (asked + extra);
  return (covered / total) * (PRECISION_FLOOR + (1 - PRECISION_FLOOR) * precision);
}

/**
 * Put candidates in order of confidence and score each one in [0, 1].
 * Candidates arrive in BM25 order, which breaks ties.
 */
export function rankByConfidence<T extends { marked: string }>(
  candidates: T[],
  concepts: Concept[]
): Array<{ row: T; confidence: number }> {
  const queryWords = [...new Set(concepts.flatMap((c) => c.alts.flat()))];
  const scored = candidates
    .map((row) => ({ row, score: evidence(row.marked, concepts, queryWords) }))
    .sort((a, b) => b.score - a.score);
  return scored.map(({ row, score }, i) => {
    // Only the first result can lead; the rest are behind something by definition.
    const gap = i === 0 ? score - (scored[1]?.score ?? 0) : 0;
    const lead = Math.min(1, gap / CLEAR_LEAD);
    return { row, confidence: Number((score * (1 - LEAD_SHARE + LEAD_SHARE * lead)).toFixed(4)) };
  });
}
