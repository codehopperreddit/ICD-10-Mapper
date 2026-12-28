import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { D1Database } from "@cloudflare/workers-types";
import codes from "@lowlysre/icd-10-cm/data/icd10.min.json";

const MIGRATIONS = new URL("../migrations/", import.meta.url);

/**
 * An in-memory database with the real schema (every migration, in order) and
 * the full FY2027 ICD-10-CM code list, behind the part of the D1 API that
 * search uses.
 */
export function createLocalD1(): D1Database {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  }

  const insert = db.prepare("INSERT INTO icd10_codes (code, description, category) VALUES (?, ?, ?)");
  db.exec("BEGIN");
  for (const [code, description] of Object.entries(codes as Record<string, string>)) {
    const category = code.slice(0, 3);
    insert.run(code.length > 3 ? `${category}.${code.slice(3)}` : code, description, category);
  }
  // E11.40 maps to HCC 18 in V24 and 37 in V28.
  db.exec(`INSERT INTO icd10_hcc_mappings (icd10_code_id, hcc_v24, hcc_v28)
           SELECT id, 18, 37 FROM icd10_codes WHERE code = 'E11.40'`);
  db.exec("COMMIT");

  const local = {
    prepare: (sql: string) => ({
      bind: (...params: Array<string | number | null>) => ({
        all: async () => ({ results: db.prepare(sql).all(...params) }),
      }),
    }),
  };
  return local as unknown as D1Database;
}
