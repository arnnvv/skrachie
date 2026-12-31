import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { serializeCookie } from "@/lib/cookies";

export function sessionTokenCookie(token: string, expiresAt: Date): string {
  return serializeCookie(SESSION_COOKIE_NAME, token, { expires: expiresAt });
}

export function blankSessionTokenCookie(): string {
  return serializeCookie(SESSION_COOKIE_NAME, "", { maxAge: 0 });
}
