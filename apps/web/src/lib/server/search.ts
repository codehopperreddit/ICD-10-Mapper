import type { D1Database } from "@cloudflare/workers-types";
import type { IcdMatch } from "@icd-mapper/shared";
import { hccJsonSql, parseHccJson } from "./hcc";
import {
  CAPS_ONLY,
  GENERIC_WORDS,
  LAY_TERMS,
  MAX_PHRASE_WORDS,
  ROMAN,
  SPELLING,
  SPELLING_RULES,
  STOPWORDS,
  SYNONYMS,
} from "./search-synonyms";
import { MARK_END, MARK_START, rankByConfidence, type Concept } from "./confidence";

/* -------------------------------------------------------------------------- */
/* Query parsing                                                              */
/* -------------------------------------------------------------------------- */

interface Word {
  /** Normalized lower-case word (spelling fixed). */
  w: string;
  /** True when the user typed it in capitals, e.g. "ALL", "AS". */
  caps: boolean;
}

/** One concept in the query: the user's words plus any known alternatives. */
interface Group {
  /** Each alternative is a list of words that must all match. */
  alts: string[][];
}

export interface ParsedQuery {
  /** Every concept must match (precise). */
  strict: string;
  /** Like strict, minus generic words such as "disease" (null if none were dropped). */
  relaxed: string | null;
  /** Any concept may match (fallback when strict finds nothing). */
  loose: string;
  /** Meaningful words the MATCH expressions leave out, e.g. the "c" of "hepatitis c". */
  unsearched: string[];
  /** Everything the user asked for, used to score how well a match answers it. */
  concepts: Concept[];
}

/** How much a generic word ("disease") counts towards confidence, against 1 for others. */
const GENERIC_WEIGHT = 0.3;

function fixSpelling(word: string): string {
  const direct = SPELLING[word];
  if (direct) return direct;
  for (const [re, rep] of SPELLING_RULES) {
    if (re.test(word)) return word.replace(re, rep);
  }
  return word;
}

function splitWords(raw: string): Word[] {
  const cleaned = raw
    .replace(/['’`]s\b/gi, "") // possessives: "Crohn's" -> "Crohn"
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  if (!cleaned) return [];
  return cleaned.split(" ").map((orig) => ({
    w: fixSpelling(orig.toLowerCase()),
    caps: orig.length > 1 && orig === orig.toUpperCase() && /\p{L}/u.test(orig),
  }));
}

function contentWords(phrase: string): string[] {
  return phrase.split(" ").filter((w) => w && !STOPWORDS.has(w));
}

/** Quote one word as an FTS5 term. Prefix-match only words long enough to be meaningful. */
function ftsTerm(word: string): string {
  const safe = word.replace(/"/g, "");
  return safe.length >= 3 && !/^\d+$/.test(safe) ? `"${safe}"*` : `"${safe}"`;
}

function altExpr(words: string[]): string {
  const terms = words.map(ftsTerm);
  return terms.length === 1 ? terms[0]! : `(${terms.join(" AND ")})`;
}

function groupExpr(g: Group): string {
  const parts = [...new Set(g.alts.map(altExpr))];
  return parts.length === 1 ? parts[0]! : `(${parts.join(" OR ")})`;
}

/** Words whose next letter is part of the name: "hepatitis C", "vitamin D". */
const LETTERED = new Set(["hepatitis", "vitamin", "influenza", "type", "group", "factor"]);

/**
 * Words that matter to the answer but are too noisy to search for. A match
 * lacking them scores lower: active stroke is not "history of stroke".
 */
function unsearchedWords(words: Word[]): string[] {
  const out = new Set<string>();
  words.forEach(({ w }, i) => {
    if (w === "history" || w === "hx") out.add("history");
    else if (/^[a-z]$/.test(w) && i > 0 && LETTERED.has(words[i - 1]!.w)) out.add(w);
  });
  return [...out];
}

/**
 * Turn free text into FTS5 MATCH expressions, expanding abbreviations
 * (LGMD -> limb girdle muscular dystrophy), lay terms (heart attack ->
 * myocardial infarction), British spellings and common typos.
 */
export function parseQuery(raw: string): ParsedQuery | null {
  const words = splitWords(raw);
  if (words.length === 0) return null;

  const groups: Group[] = [];
  let i = 0;
  while (i < words.length) {
    let matched = false;
    for (let n = Math.min(MAX_PHRASE_WORDS, words.length - i); n >= 1; n--) {
      const slice = words.slice(i, i + n);
      const key = slice.map((x) => x.w).join(" ");
      const lay = LAY_TERMS[key];
      const expansions = lay ?? SYNONYMS[key];
      if (!expansions) continue;
      if (n === 1 && CAPS_ONLY.has(key) && !slice[0]!.caps) continue;
      const alts = [key, ...expansions].map(contentWords).filter((a) => a.length > 0);
      // Lay phrases are replaced outright; a 2-letter abbreviation on its own
      // ("ms", "ra") matches noise as a literal word, so rely on its expansions.
      const filtered = lay || (n === 1 && key.length <= 2) ? alts.slice(1) : alts;
      groups.push({ alts: filtered.length ? filtered : alts });
      i += n;
      matched = true;
      break;
    }
    if (matched) continue;
    const { w } = words[i]!;
    i += 1;
    if (STOPWORDS.has(w)) continue;
    // Single letters carry no signal unless they are a number ("type 2").
    if (w.length < 2 && !/^\d$/.test(w)) continue;
    const roman = ROMAN[w];
    groups.push({ alts: roman ? [[w], [roman]] : [[w]] });
  }

  if (groups.length === 0) return null;
  const exprs = groups.map(groupExpr);
  const isGeneric = (g: Group) =>
    g.alts.length === 1 && g.alts[0]!.length === 1 && GENERIC_WORDS.has(g.alts[0]![0]!);
  const kept = groups.filter((g) => !isGeneric(g));
  const relaxed =
    kept.length > 0 && kept.length < groups.length ? kept.map(groupExpr).join(" AND ") : null;
  const concepts: Concept[] = groups.map((g) => ({
    alts: g.alts,
    weight: isGeneric(g) ? GENERIC_WEIGHT : 1,
  }));
  const unsearched = unsearchedWords(words);
  for (const w of unsearched) concepts.push({ alts: [[w]], weight: 1 });
  return { strict: exprs.join(" AND "), relaxed, loose: exprs.join(" OR "), unsearched, concepts };
}

/** Back-compat helper: the precise MATCH expression for a query. */
export function buildFtsQuery(raw: string): string | null {
  return parseQuery(raw)?.strict ?? null;
}

/* -------------------------------------------------------------------------- */
/* ICD code lookup ("E11.9", "e119", "G71.03")                                 */
/* -------------------------------------------------------------------------- */

const CODE_RE = /^[A-Z]\d[0-9A-Z](?:\.?[0-9A-Z]{1,4})?$/;

/** Returns the dotted code prefix if the whole query looks like an ICD-10 code. */
export function parseCodeQuery(raw: string): string | null {
  const s = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!CODE_RE.test(s)) return null;
  const bare = s.replace(".", "");
  return bare.length > 3 ? `${bare.slice(0, 3)}.${bare.slice(3)}` : bare;
}

/* -------------------------------------------------------------------------- */
/* In-isolate result cache                                                    */
/* -------------------------------------------------------------------------- */

const MEMO_MAX = 500;
const MEMO_TTL_MS = 60 * 60 * 1000;
const memo = new Map<string, { at: number; value: IcdMatch[] }>();

function memoGet(key: string): IcdMatch[] | undefined {
  const hit = memo.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > MEMO_TTL_MS) {
    memo.delete(key);
    return undefined;
  }
  // Refresh LRU position.
  memo.delete(key);
  memo.set(key, hit);
  return hit.value;
}

function memoSet(key: string, value: IcdMatch[]): void {
  memo.set(key, { at: Date.now(), value });
  if (memo.size > MEMO_MAX) memo.delete(memo.keys().next().value as string);
}

/**
 * Canonical cache key for a query: two queries that search for the same
 * thing ("Heart attack", "heart  attack") share one key.
 */
export function searchCacheKey(query: string, limit: number): string {
  const code = parseCodeQuery(query);
  const parsed = parseQuery(query);
  // "stroke" and "history of stroke" search alike but score differently.
  return `${limit}:${code ?? ""}|${parsed?.unsearched.join(" ") ?? ""}|${parsed?.strict ?? ""}`;
}

/* -------------------------------------------------------------------------- */
/* Search                                                                     */
/* -------------------------------------------------------------------------- */

interface CodeRow {
  id: number;
  code: string;
  description: string;
  category: string | null;
  chapter: string | null;
  /** JSON from hccJsonSql. */
  hcc: string;
}

interface FtsRow extends CodeRow {
  /** Description with the matched words wrapped in MARK_START / MARK_END. */
  marked: string;
}

/**
 * Rank inside the full-text index and join only the winners. Joining every
 * match first reads about three rows per match, which adds up fast against
 * D1's daily read limit. The inner limit leaves room for equal ranks, where
 * the shorter description goes first.
 */
async function runFts(db: D1Database, match: string): Promise<FtsRow[]> {
  const { results } = await db
    .prepare(
      // HCCs are looked up outside the LIMIT, so only for the rows returned.
      `SELECT t.*, ${hccJsonSql("t.id")} AS hcc
       FROM (
         SELECT c.id, c.code, c.description, c.category, c.chapter, f.marked, f.r
         FROM (
           SELECT rowid AS id, rank AS r, highlight(icd10_fts, 0, ?2, ?3) AS marked
           FROM icd10_fts
           WHERE icd10_fts MATCH ?1
           ORDER BY rank
           LIMIT 50
         ) f
         JOIN icd10_codes c ON c.id = f.id
         ORDER BY f.r, length(c.description)
         LIMIT ?4
       ) t
       ORDER BY t.r, length(t.description)`
    )
    .bind(match, MARK_START, MARK_END, CANDIDATES)
    .all<FtsRow>();
  return results ?? [];
}

/**
 * Candidates scored per search. Always the same number, so a query gets the
 * same top match and confidence whatever `limit` is. At least the API's
 * maximum limit (20).
 */
const CANDIDATES = 20;

function toMatches(rows: FtsRow[], concepts: Concept[], limit: number): IcdMatch[] {
  return rankByConfidence(rows, concepts)
    .slice(0, limit)
    .map(({ row, confidence }) => ({
      id: row.id,
      code: row.code,
      description: row.description,
      category: row.category,
      chapter: row.chapter,
      hcc: parseHccJson(row.hcc),
      confidence,
    }));
}

async function searchByCode(db: D1Database, prefix: string, limit: number): Promise<IcdMatch[]> {
  // Range scan on the UNIQUE(code) index: every code starting with `prefix`.
  const { results } = await db
    .prepare(
      `SELECT r.*, ${hccJsonSql("r.id")} AS hcc
       FROM (
         SELECT id, code, description, category, chapter
         FROM icd10_codes
         WHERE code >= ?1 AND code < ?2
         ORDER BY length(code), code
         LIMIT ?3
       ) r
       ORDER BY length(r.code), r.code`
    )
    .bind(prefix, `${prefix}~`, Math.max(limit, 2))
    .all<CodeRow>();
  const rows = results ?? [];
  // A partial code ("E11") that several codes start with doesn't pick one.
  const other = rows.length === 1 ? 0.9 : 0.5;
  return rows.slice(0, limit).map((r) => ({
    ...r,
    hcc: parseHccJson(r.hcc),
    confidence: r.code === prefix ? 1 : other,
  }));
}

async function searchUncached(db: D1Database, query: string, limit: number): Promise<IcdMatch[]> {
  const code = parseCodeQuery(query);
  if (code) {
    const byCode = await searchByCode(db, code, limit);
    if (byCode.length > 0) return byCode;
  }

  const parsed = parseQuery(query);
  if (!parsed) return [];

  let rows = await runFts(db, parsed.strict);
  if (rows.length === 0 && parsed.relaxed) rows = await runFts(db, parsed.relaxed);
  // Nothing matched every word: fall back to "any word".
  if (rows.length === 0 && parsed.loose !== parsed.strict) {
    rows = await runFts(db, parsed.loose);
  }
  return toMatches(rows, parsed.concepts, limit);
}

/**
 * Search with an in-isolate cache in front of D1. Returns whether the
 * result came from the cache so the API can report it.
 */
export async function searchIcdCached(
  db: D1Database,
  query: string,
  limit = 5
): Promise<{ matches: IcdMatch[]; cached: boolean }> {
  const key = searchCacheKey(query, limit);
  const hit = memoGet(key);
  if (hit) return { matches: hit, cached: true };
  const matches = await searchUncached(db, query, limit);
  memoSet(key, matches);
  return { matches, cached: false };
}

export async function searchIcd(
  db: D1Database,
  query: string,
  limit = 5
): Promise<IcdMatch[]> {
  return (await searchIcdCached(db, query, limit)).matches;
}
