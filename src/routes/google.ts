import { createSession, generateSessionToken } from "@/lib/auth";
import {
  GOOGLE_ISSUER,
  GOOGLE_OAUTH_CODE_VERIFIER_COOKIE_NAME,
  GOOGLE_OAUTH_NONCE_COOKIE_NAME,
  GOOGLE_OAUTH_STATE_COOKIE_NAME,
  OAUTH_COOKIE_MAX_AGE_SECONDS,
} from "@/lib/constants";
import { getCookie, serializeCookie } from "@/lib/cookies";
import { getCurrentSession } from "@/lib/current-session";
import { redirect, text } from "@/lib/http";
import {
  generateCodeVerifier,
  generateNonce,
  generateState,
  google,
} from "@/lib/oauth";
import { ObjectParser } from "@/lib/parser";
import { globalGETRateLimit } from "@/lib/requests";
import { sessionTokenCookie } from "@/lib/session";
import { EmailInUseError, upsertUser } from "@/lib/user";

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
    !state ||
    !storedState ||
    !codeVerifier ||
    !nonce ||
    state !== storedState
  ) {
    // Keep the cookies: they may belong to a newer sign-in in another tab.
    return text("Invalid OAuth state. Please try again.", 400);
  }

  // Providers may not send `iss`, but if they do it must be their own.
  if ((url.searchParams.get("iss") ?? GOOGLE_ISSUER) !== GOOGLE_ISSUER) {
    return text("Invalid OAuth issuer. Please try again.", 400, clearCookies);
  }

  if (!code) {
    const error = url.searchParams.get("error");
    if (error !== "access_denied") {
      console.error(`OAuth provider error: ${JSON.stringify(error)}`);
    }
    return redirect("/", clearCookies);
  }

  try {
    const tokens = await google.validateAuthorizationCode(code, codeVerifier);
    const claims = await google.validateIdToken(tokens.idToken(), nonce);

    const claimsParser = new ObjectParser(claims);
    const googleId = claimsParser.getString("sub");
    const email = claimsParser.getString("email");

    if (!claimsParser.getBoolean("email_verified")) {
      return text("Please verify your Google email.", 400, clearCookies);
    }

    const userId = await upsertUser("google", {
      providerId: googleId,
      email,
      // Google does not guarantee a name or picture.
      name: claimsParser.getOptionalString("name") ?? email,
      picture: claimsParser.getOptionalString("picture") ?? "",
    });

    const sessionToken = generateSessionToken();
    const newSession = await createSession(sessionToken, userId);

    return redirect("/", [
      ...clearCookies,
      sessionTokenCookie(sessionToken, newSession.expires_at),
    ]);
  } catch (e) {
    if (e instanceof EmailInUseError) {
      return text(
        "An account with this email already exists. Sign in with your original provider.",
        409,
        clearCookies,
      );
    }
    console.error(`OAuth callback error: ${e}`);
    return text("Authentication failed. Please try again.", 500, clearCookies);
  }
}
