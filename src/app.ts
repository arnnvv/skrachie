import { invalidateSession } from "@/lib/auth";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { getCookie } from "@/lib/cookies";
import { getCurrentSession } from "@/lib/current-session";
import { isSameOrigin, json, redirect, text } from "@/lib/http";
import { globalGETRateLimit, globalPOSTRateLimit } from "@/lib/requests";
import { blankSessionTokenCookie, sessionTokenCookie } from "@/lib/session";
import { githubCallback, githubLogin } from "@/routes/github";
import { googleCallback, googleLogin } from "@/routes/google";

type Handler = (request: Request) => Response | Promise<Response>;

async function me(request: Request): Promise<Response> {
  if (!(await globalGETRateLimit(request))) {
    return text("Too many requests", 429);
  }

  const { user, session } = await getCurrentSession(request);
  if (session === null) return text("Unauthorized", 401);

  const { name, email, picture } = user;
  // Keep the cookie's expiry in step with the session's, which may have moved.
  const token = getCookie(request, SESSION_COOKIE_NAME) as string;
  return json({ name, email, picture }, [
    sessionTokenCookie(token, session.expires_at),
  ]);
}

async function logout(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) {
    return text("Forbidden", 403);
  }

  const { session } = await getCurrentSession(request);
  if (session === null) return redirect("/", [], 303);

  if (!(await globalPOSTRateLimit(request))) {
    return text("Too many requests", 429);
  }

  await invalidateSession(session.id);
  return redirect("/", [blankSessionTokenCookie()], 303);
}

const routes = new Map<string, Handler>([
  ["GET /api/me", me],
  ["GET /login/google", googleLogin],
  ["GET /login/google/callback", googleCallback],
  ["GET /login/github", githubLogin],
  ["GET /login/github/callback", githubCallback],
  ["POST /api/logout", logout],
]);

export async function handle(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/(?<=.)\/+$/, "");
  const method = request.method === "HEAD" ? "GET" : request.method;
  const route = routes.get(`${method} ${path}`);
  if (!route) return text("Not found", 404);

  try {
    return await route(request);
  } catch (e) {
    console.error(`Unhandled error on ${method} ${path}: ${e}`);
    return text("An unexpected error occurred.", 500);
  }
}
