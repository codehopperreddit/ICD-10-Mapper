export interface IcdCode {
  id: number;
  code: string;
  description: string;
  category: string | null;
  chapter: string | null;
}

/**
 * CMS risk-adjustment categories for a code, by model version. A code can sit
 * in several categories of one model; an empty list means it has none there.
 */
export interface HccCategories {
  v24: number[];
  v28: number[];
  esrd_v21: number[];
  esrd_v24: number[];
  rxhcc_v08: number[];
}

export interface IcdMatch extends IcdCode {
  hcc: HccCategories;
  /**
   * How well the description answers the query, in [0, 1]. Highest first, and
   * the same for a given query whatever `limit` is.
   */
  confidence: number;
}

export interface BulkRowResult {
  input: string;
  matches: IcdMatch[];
}

export type BulkJobStatus = "queued" | "processing" | "completed" | "failed";

export interface BulkJob {
  id: string;
  r2_output_key: string | null;
  status: BulkJobStatus;
  row_count: number | null;
  error: string | null;
  created_at: string;
  completed_at: string | null;
}
