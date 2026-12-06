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

export interface CreateBulkJobResponse {
  job: BulkJob;
  uploadInstructions?: string;
}

export interface BulkJobResponse {
  job: BulkJob;
  downloadUrl: string | null;
}
