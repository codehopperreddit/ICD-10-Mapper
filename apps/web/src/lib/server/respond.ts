export function json(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    // Responses can echo clinical text, so nothing along the way should keep them.
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...(headers ?? {}) },
  });
}

export function apiError(
  error: string,
  message: string,
  status: number,
  headers?: Record<string, string>
): Response {
  return json({ error, message }, status, headers);
}
