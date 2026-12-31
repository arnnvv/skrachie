import { createSession, generateSessionToken } from "../lib/auth.js";
import {
  GITHUB_OAUTH_CODE_VERIFIER_COOKIE_NAME,
  GITHUB_OAUTH_STATE_COOKIE_NAME,
  OAUTH_COOKIE_MAX_AGE_SECONDS,
} from "../lib/constants.js";
import { getCookie, serializeCookie } from "../lib/cookies.js";
import { getCurrentSession } from "../lib/current-session.js";
import type { GitHubEmail } from "../lib/github.js";
import { redirect, text } from "../lib/http.js";
import { generateCodeVerifier, generateState, github } from "../lib/oauth.js";
import { globalGETRateLimit } from "../lib/requests.js";
import { sessionTokenCookie } from "../lib/session.js";
import { upsertUserFromGitHubProfile } from "../lib/user.js";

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

  if (
    !code ||
    !state ||
    !storedState ||
    !codeVerifier ||
    state !== storedState
  ) {
    return text("Invalid OAuth state. Please try again.", 400, clearCookies);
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

    const user = await upsertUserFromGitHubProfile(
      githubUser.id.toString(),
      primaryEmail.email,
      githubUser.name ?? githubUser.login,
      githubUser.avatar_url,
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
