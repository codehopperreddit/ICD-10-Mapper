import type { IcdMatch, BulkJob } from "./icd";

export interface ApiError {
  error: string;
  message: string;
}

export interface SearchResponse {
  query: string;
  matches: IcdMatch[];
  cached: boolean;
}

export interface BulkLookupResponse {
  /** Best match for each text in the request, in the same order. */
  results: Array<IcdMatch | null>;
}

export interface CreateBulkJobResponse {
  job: BulkJob;
  uploadInstructions?: string;
}

export interface BulkJobResponse {
  job: BulkJob;
  downloadUrl: string | null;
}
