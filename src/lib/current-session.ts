import type { SessionValidationResult } from "@/lib/auth";
import { validateSessionToken } from "@/lib/auth";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { getCookie } from "@/lib/cookies";

export async function getCurrentSession(
  request: Request,
): Promise<SessionValidationResult> {
  const token = getCookie(request, SESSION_COOKIE_NAME);
  if (token === null) {
    return { session: null, user: null };
  }
  return validateSessionToken(token);
}
