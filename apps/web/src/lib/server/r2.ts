export function inputKey(jobId: string): string {
  return `bulk/${jobId}/input.csv`;
}

export function outputKey(jobId: string): string {
  return `bulk/${jobId}/output.csv`;
}
