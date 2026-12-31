import type { SessionValidationResult } from "./auth.js";
import { validateSessionToken } from "./auth.js";
import { SESSION_COOKIE_NAME } from "./constants.js";
import { getCookie } from "./cookies.js";

export async function getCurrentSession(
  request: Request,
): Promise<SessionValidationResult> {
  const token = getCookie(request, SESSION_COOKIE_NAME);
  if (token === null) {
    return { session: null, user: null };
  }
  return validateSessionToken(token);
}
