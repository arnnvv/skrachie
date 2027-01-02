import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { serializeCookie } from "@/lib/cookies";

export function sessionTokenCookie(token: string, expiresAt: Date) {
  return serializeCookie(SESSION_COOKIE_NAME, token, { expires: expiresAt });
}

export function blankSessionTokenCookie() {
  return serializeCookie(SESSION_COOKIE_NAME, "", { maxAge: 0 });
}
