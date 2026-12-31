import { createSession, generateSessionToken } from "../lib/auth.js";
import {
  GOOGLE_OAUTH_CODE_VERIFIER_COOKIE_NAME,
  GOOGLE_OAUTH_NONCE_COOKIE_NAME,
  GOOGLE_OAUTH_STATE_COOKIE_NAME,
  OAUTH_COOKIE_MAX_AGE_SECONDS,
} from "../lib/constants.js";
import { getCookie, serializeCookie } from "../lib/cookies.js";
import { getCurrentSession } from "../lib/current-session.js";
import { redirect, text } from "../lib/http.js";
import {
  generateCodeVerifier,
  generateNonce,
  generateState,
  google,
} from "../lib/oauth.js";
import { ObjectParser } from "../lib/parser.js";
import { globalGETRateLimit } from "../lib/requests.js";
import { sessionTokenCookie } from "../lib/session.js";
import { upsertUserFromGoogleProfile } from "../lib/user.js";

export async function googleLogin(request: Request): Promise<Response> {
  if (!(await globalGETRateLimit(request))) {
    return text("Too many requests", 429);
  }

  const { session } = await getCurrentSession(request);
  if (session !== null) {
    return redirect("/");
  }

  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  const nonce = generateNonce();

  const url = await google.createAuthorizationURL(state, codeVerifier, nonce, [
    "openid",
    "profile",
    "email",
  ]);

  const cookieOptions = { maxAge: OAUTH_COOKIE_MAX_AGE_SECONDS };

  return redirect(url, [
    serializeCookie(GOOGLE_OAUTH_STATE_COOKIE_NAME, state, cookieOptions),
    serializeCookie(
      GOOGLE_OAUTH_CODE_VERIFIER_COOKIE_NAME,
      codeVerifier,
      cookieOptions,
    ),
    serializeCookie(GOOGLE_OAUTH_NONCE_COOKIE_NAME, nonce, cookieOptions),
  ]);
}

export async function googleCallback(request: Request): Promise<Response> {
  if (!(await globalGETRateLimit(request))) {
    return text("Too many requests", 429);
  }

  const { session } = await getCurrentSession(request);
  if (session !== null) {
    return redirect("/");
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const storedState = getCookie(request, GOOGLE_OAUTH_STATE_COOKIE_NAME);
  const codeVerifier = getCookie(
    request,
    GOOGLE_OAUTH_CODE_VERIFIER_COOKIE_NAME,
  );
  const nonce = getCookie(request, GOOGLE_OAUTH_NONCE_COOKIE_NAME);

  const clearCookies = [
    GOOGLE_OAUTH_STATE_COOKIE_NAME,
    GOOGLE_OAUTH_CODE_VERIFIER_COOKIE_NAME,
    GOOGLE_OAUTH_NONCE_COOKIE_NAME,
  ].map((name) => serializeCookie(name, "", { maxAge: 0 }));

  if (
    !code ||
    !state ||
    !storedState ||
    !codeVerifier ||
    !nonce ||
    state !== storedState
  ) {
    return text("Invalid OAuth state. Please try again.", 400, clearCookies);
  }

  try {
    const tokens = await google.validateAuthorizationCode(code, codeVerifier);
    const claims = await google.validateIdToken(tokens.idToken(), nonce);

    const claimsParser = new ObjectParser(claims);
    const googleId = claimsParser.getString("sub");
    const name = claimsParser.getString("name");
    const picture = claimsParser.getString("picture");
    const email = claimsParser.getString("email");

    const user = await upsertUserFromGoogleProfile(
      googleId,
      email,
      name,
      picture,
    );

    const sessionToken = generateSessionToken();
    const newSession = await createSession(sessionToken, user.id);

    return redirect("/", [
      ...clearCookies,
      sessionTokenCookie(sessionToken, newSession.expires_at),
    ]);
  } catch (e) {
    console.error(`OAuth callback error: ${e}`);
    return text("Authentication failed. Please try again.", 500, clearCookies);
  }
}
