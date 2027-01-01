import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { IcdMatch } from "@icd-mapper/shared";
import { TEMPLATE_PATH, decodeCsv, diagnosesIn, findDiagnosisColumn, readBulkCsv, writeBulkCsv } from "@/lib/bulk-csv";
import { CsvError, parseLine } from "@/lib/server/csv";

const match = (code: string): IcdMatch => ({
  id: 1,
  code,
  description: `About ${code}`,
  category: null,
  chapter: null,
  confidence: 0.9,
  hcc: { v24: [], v28: [], esrd_v21: [], esrd_v24: [], rxhcc_v08: [] },
});

/** Map a file where every diagnosis finds a code, and return the output rows as cells. */
function map(text: string, maxRows = 100) {
  const csv = readBulkCsv(text, maxRows);
  const column = findDiagnosisColumn(csv.headers);
  const texts = diagnosesIn(csv, column);
  const result = writeBulkCsv(csv, column, new Map(texts.map((t) => [t, match(`<${t}>`)])));
  return { ...result, texts, csv };
}

describe("reading", () => {
  it("treats an inch mark as text instead of swallowing the rows after it", () => {
    const { csv, texts } = map('id,diagnosis_text\n1,5" laceration\n2,asthma\n3,gout\n');
    expect(csv.lines).toHaveLength(3);
    expect(texts).toEqual(['5" laceration', "asthma", "gout"]);
  });

  it("reads quoted commas, line breaks and doubled quotes", () => {
    const { texts, csv } = map('id,diagnosis_text\r\n1,"asthma,\r\nmild ""x"""\r\n2,gout\r\n');
    expect(texts).toEqual(['asthma, mild "x"', "gout"]);
    expect(csv.lineNumbers).toEqual([2, 4]);
  });

  it("reports the line of a quote that is never closed", () => {
    expect(() => readBulkCsv('id,diagnosis_text\n1,asthma\n2,"gout\n3,flu\n', 100)).toThrow(
      new CsvError("quote", 3)
    );
  });

  it.each([";", "\t", "|"])("detects %j as the separator and keeps it", (d) => {
    const { text, texts } = map(`id${d}diagnosis_text\n1${d}asthma, mild\n`);
    expect(texts).toEqual(["asthma, mild"]);
    expect(text.split("\n")[0]).toContain(`id${d}diagnosis_text${d}icd10_code${d}`);
  });

  it("quotes cells that contain the file's own separator", () => {
    const { text } = map('diagnosis_text;note\nasthma;"a;b"\n');
    expect(parseLine(text.split("\n")[1]!, ";").slice(0, 2)).toEqual(["asthma", "a;b"]);
  });

  it("decodes UTF-8 with and without a marker, UTF-16 and Windows-1252", () => {
    const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("José", "utf16le")]);
    for (const bytes of [Buffer.from("José"), Buffer.from("\ufeffJosé"), Buffer.from("José", "latin1"), utf16]) {
      expect(decodeCsv(bytes)).toBe("José");
    }
  });

  it("finds the diagnosis column whatever its case and spacing", () => {
    expect(findDiagnosisColumn(["ID", "Diagnosis Text"])).toBe(1);
    expect(findDiagnosisColumn(["dx", "diagnosis_text"])).toBe(1);
    expect(findDiagnosisColumn(["id", "notes"])).toBe(-1);
  });

  it("limits rows and columns", () => {
    expect(() => readBulkCsv("dx\na\nb\nc\n", 2)).toThrow(new CsvError("rows", 4));
    expect(readBulkCsv("dx\na\nb\n\n\n", 2).lines).toHaveLength(2);
    expect(() => readBulkCsv(`dx,b\na,${"x,".repeat(200)}x\n`, 2)).toThrow(new CsvError("columns", 2));
  });
});

describe("writing", () => {
  const rows = (text: string) => text.trimEnd().split("\n").map((l) => parseLine(l, ","));

  it("keeps the file's own columns, order and repeated names", () => {
    const { text } = map("note,note,2024,diagnosis_text,icd10_code,confidence\na,b,x,asthma,J45.20,checked\n");
    const [head, row] = rows(text);
    expect(head!.slice(0, 9)).toEqual([
      "note", "note", "2024", "diagnosis_text", "icd10_code", "confidence",
      "icd10_code_2", "icd10_description", "confidence_2",
    ]);
    expect(row!.slice(0, 9)).toEqual(["a", "b", "x", "asthma", "J45.20", "checked", "<asthma>", "About <asthma>", "0.9000"]);
  });

  it("keeps blank lines between rows", () => {
    const { text, summary } = map("diagnosis_text\nasthma\n\ngout\n\n");
    expect(rows(text).map((r) => r[0])).toEqual(["diagnosis_text", "asthma", "", "gout"]);
    expect(summary).toMatchObject({ rows: 3, mapped: 2, blank: 1 });
  });

  it("keeps extra cells and doesn't guess a code for a shifted row", () => {
    const { text, texts, summary } = map("id,diagnosis_text,age\n1,diabetes, type 2,55\n2,asthma,40\n3,gout,41,,\n");
    expect(texts).toEqual(["asthma", "gout"]);
    const [head, shifted, ok] = rows(text);
    expect(head!.slice(0, 5)).toEqual(["id", "diagnosis_text", "age", "extra_1", "icd10_code"]);
    expect(shifted!.slice(0, 5)).toEqual(["1", "diabetes", " type 2", "55", ""]);
    expect(ok!.slice(0, 5)).toEqual(["2", "asthma", "40", "", "<asthma>"]);
    expect(summary.extraCellLines).toEqual([2]);
  });

  it("treats unquoted commas in a one-column list as part of the diagnosis", () => {
    expect(map("diagnosis\ndiabetes, type 2\n").texts).toEqual(["diabetes, type 2"]);
  });

  it("looks up each different diagnosis once", () => {
    expect(map("dx\nasthma\n asthma \ngout\nasthma\n").texts).toEqual(["asthma", "gout"]);
  });
});

describe("template", () => {
  it("is a file the uploader maps in full", () => {
    const file = readFileSync(new URL(`../public${TEMPLATE_PATH}`, import.meta.url));
    const { csv, summary } = map(decodeCsv(file));
    expect(csv.headers).toEqual(["row_id", "diagnosis_text"]);
    expect(summary.rows).toBeGreaterThan(0);
    expect(summary).toMatchObject({ mapped: summary.rows, blank: 0, extraCellLines: [] });
  });
});
