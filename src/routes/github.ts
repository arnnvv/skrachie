import { createSession, generateSessionToken } from "@/lib/auth";
import {
  GITHUB_ISSUER,
  GITHUB_OAUTH_CODE_VERIFIER_COOKIE_NAME,
  GITHUB_OAUTH_STATE_COOKIE_NAME,
  OAUTH_COOKIE_MAX_AGE_SECONDS,
} from "@/lib/constants";
import { getCookie, serializeCookie } from "@/lib/cookies";
import { getCurrentSession } from "@/lib/current-session";
import type { GitHubEmail } from "@/lib/github";
import { redirect, text } from "@/lib/http";
import { generateCodeVerifier, generateState, github } from "@/lib/oauth";
import { globalGETRateLimit } from "@/lib/requests";
import { sessionTokenCookie } from "@/lib/session";
import { EmailInUseError, upsertUser } from "@/lib/user";

export async function githubLogin(request: Request): Promise<Response> {
  if (!(await globalGETRateLimit(request))) {
    return text("Too many requests", 429);
  }

  const { session } = await getCurrentSession(request);
  if (session !== null) {
    return redirect("/");
  }

  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  const url = await github.createAuthorizationURLWithPKCE(state, codeVerifier, [
    "user:email",
  ]);

  const cookieOptions = { maxAge: OAUTH_COOKIE_MAX_AGE_SECONDS };

  return redirect(url, [
    serializeCookie(GITHUB_OAUTH_STATE_COOKIE_NAME, state, cookieOptions),
    serializeCookie(
      GITHUB_OAUTH_CODE_VERIFIER_COOKIE_NAME,
      codeVerifier,
      cookieOptions,
    ),
  ]);
}

export async function githubCallback(request: Request): Promise<Response> {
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

  const storedState = getCookie(request, GITHUB_OAUTH_STATE_COOKIE_NAME);
  const codeVerifier = getCookie(
    request,
    GITHUB_OAUTH_CODE_VERIFIER_COOKIE_NAME,
  );

  const clearCookies = [
    GITHUB_OAUTH_STATE_COOKIE_NAME,
    GITHUB_OAUTH_CODE_VERIFIER_COOKIE_NAME,
  ].map((name) => serializeCookie(name, "", { maxAge: 0 }));

  if (!state || !storedState || !codeVerifier || state !== storedState) {
    // Keep the cookies: they may belong to a newer sign-in in another tab.
    return text("Invalid OAuth state. Please try again.", 400);
  }

  // Providers may not send `iss`, but if they do it must be their own.
  if ((url.searchParams.get("iss") ?? GITHUB_ISSUER) !== GITHUB_ISSUER) {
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
    const tokens = await github.validateAuthorizationCode(code, codeVerifier);
    const accessToken = tokens.accessToken();

    const githubUser = await github.getUser(accessToken);
    const githubEmails = await github.getEmails(accessToken);

    const primaryEmail = githubEmails.find(
      (email: GitHubEmail) => email.primary && email.verified,
    );

    if (!primaryEmail) {
      return text(
        "Please verify your primary GitHub email.",
        400,
        clearCookies,
      );
    }

    const userId = await upsertUser("github", {
      providerId: githubUser.id.toString(),
      email: primaryEmail.email,
      name: githubUser.name ?? githubUser.login,
      picture: githubUser.avatar_url,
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
