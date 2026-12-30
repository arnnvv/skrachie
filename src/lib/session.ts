import { SESSION_COOKIE_NAME } from "./constants.js";
import { serializeCookie } from "./cookies.js";

export function sessionTokenCookie(token: string, expiresAt: Date): string {
  return serializeCookie(SESSION_COOKIE_NAME, token, { expires: expiresAt });
}

export function blankSessionTokenCookie(): string {
  return serializeCookie(SESSION_COOKIE_NAME, "", { maxAge: 0 });
}
