import { beforeAll, describe, expect, it } from "vitest";
import type { D1Database } from "@cloudflare/workers-types";
import { parseCodeQuery, searchIcdCached } from "@/lib/server/search";
import { createLocalD1 } from "./local-d1";

let db: D1Database;
const searchIcd = async (...args: Parameters<typeof searchIcdCached>) =>
  (await searchIcdCached(...args)).matches;

beforeAll(() => {
  db = createLocalD1();
});

/** Queries whose first result must be this code. */
const FIRST: Array<[query: string, code: string]> = [
  // Plain descriptions
  ["type 2 diabetes with neuropathy", "E11.40"],
  ["type 2 diabetes", "E11.9"],
  ["type 1 diabetes with ketoacidosis", "E10.10"],
  ["essential hypertension", "I10"],
  ["heart failure", "I50.9"],
  ["atrial fibrillation", "I48.91"],
  ["asthma", "J45.909"],
  ["chest pain", "R07.9"],
  ["low back pain", "M54.50"],
  ["obstructive sleep apnea", "G47.33"],
  ["iron deficiency anemia", "D50.9"],
  ["hypothyroidism", "E03.9"],
  ["obesity", "E66.9"],
  ["gout", "M10.9"],
  ["schizophrenia", "F20.9"],
  ["bipolar disorder", "F31.9"],
  ["major depressive disorder, recurrent", "F33.9"],
  ["Crohn's disease", "K50.90"],
  ["covid-19", "U07.1"],
  // Abbreviations
  ["T2DM", "E11.9"],
  ["COPD", "J44.9"],
  ["CHF", "I50.9"],
  ["CKD stage 3", "N18.30"],
  ["ESRD", "N18.6"],
  ["AFib", "I48.91"],
  ["ALS", "G12.21"],
  ["MS", "G35.D"],
  ["RA", "M06.9"],
  ["SLE", "M32.9"],
  ["PTSD", "F43.10"],
  ["ADHD", "F90.9"],
  ["GERD", "K21.9"],
  ["BPH", "N40.0"],
  ["LGMD", "G71.039"],
  // Everyday words
  ["high blood pressure", "I10"],
  ["mini stroke", "G45.9"],
  ["kidney stone", "N20.0"],
  // British spelling
  ["anaemia", "D64.9"],
  ["haemophilia", "D66"],
  ["oesophageal varices", "I85.00"],
  // Codes
  ["E11.9", "E11.9"],
  ["e119", "E11.9"],
];

/** Queries where the code only has to be among the first five results. */
const TOP_FIVE: Array<[query: string, code: string]> = [
  ["heart attack", "I21.9"],
  ["UTI", "N39.0"],
  ["PE", "I26.99"],
  ["ALL", "C91.00"],
  ["lung cancer", "C34.90"],
  ["osteoporosis", "M81.0"],
];

describe("search on the full ICD-10-CM list", () => {
  it.each(FIRST)("%s → %s first", async (query, code) => {
    const matches = await searchIcd(db, query, 5);
    expect(matches[0]?.code).toBe(code);
  });

  it.each(TOP_FIVE)("%s → %s in the top five", async (query, code) => {
    const matches = await searchIcd(db, query, 5);
    expect(matches.map((m) => m.code)).toContain(code);
  });

  it("returns HCC categories with the code", async () => {
    const [top] = await searchIcd(db, "E11.40", 1);
    expect(top?.hcc).toMatchObject({ v24: [18], v28: [37] });
  });

  it("orders by confidence, within 0 to 1, whatever the limit", async () => {
    const five = await searchIcd(db, "heart failure", 5);
    const scores = five.map((m) => m.confidence);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(Math.max(...scores)).toBeLessThanOrEqual(1);
    expect(Math.min(...scores)).toBeGreaterThanOrEqual(0);

    const [one] = await searchIcd(db, "heart failure", 1);
    expect(one).toEqual(five[0]);
  });

  it.each(["", "   ", "???", "the of and", '"', "NEAR(", "a* OR b"])(
    "does not throw on %j",
    async (query) => {
      await expect(searchIcd(db, query, 5)).resolves.toBeInstanceOf(Array);
    }
  );
});

describe("parseCodeQuery", () => {
  it.each([
    ["E11.9", "E11.9"],
    [" e119 ", "E11.9"],
    ["G7103", "G71.03"],
    ["E11", "E11"],
    ["C4A", "C4A"],
    ["asthma", null],
    ["type 2", null],
  ])("%j → %j", (query, code) => {
    expect(parseCodeQuery(query)).toBe(code);
  });
});
