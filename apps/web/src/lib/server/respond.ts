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

/** Today's share of the database is used up; it resets at midnight UTC. */
export function dailyLimitError(): Response {
  const now = new Date();
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return apiError(
    "daily_limit",
    "Bulk mapping has reached its free limit for today. It resets at midnight UTC.",
    503,
    { "Retry-After": String(Math.ceil((midnight - now.getTime()) / 1000)) }
  );
}
