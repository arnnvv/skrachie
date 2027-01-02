function respond(
  body: string | null,
  status: number,
  headers: Record<string, string>,
  cookies: string[],
): Response {
  const response = new Response(body, {
    status,
    headers: { "cache-control": "private, no-store", ...headers },
  });
  for (const cookie of cookies) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}

export function redirect(
  location: string | URL,
  cookies: string[] = [],
  status = 302,
): Response {
  return respond(null, status, { location: location.toString() }, cookies);
}

export function text(
  body: string,
  status: number,
  cookies: string[] = [],
): Response {
  return respond(
    body,
    status,
    { "content-type": "text/plain; charset=utf-8" },
    cookies,
  );
}

export function json(body: unknown, cookies: string[] = []): Response {
  return respond(
    JSON.stringify(body),
    200,
    { "content-type": "application/json" },
    cookies,
  );
}

// Rejects cross-site form posts (CSRF).
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin === null || host === null) return false;
  return URL.parse(origin)?.host === host;
}
