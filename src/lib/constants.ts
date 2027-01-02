export const SESSION_COOKIE_NAME = "session";
export const SESSION_MAX_AGE_SECONDS = 2592000; // 60 * 60 * 24 * 30
export const SESSION_ABSOLUTE_MAX_AGE_SECONDS = 7776000; // 60 * 60 * 24 * 90
export const SESSION_REFRESH_THRESHOLD_SECONDS = 1296000; // 60 * 60 * 24 * 15

export const GOOGLE_OAUTH_STATE_COOKIE_NAME = "google_oauth_state";
export const GOOGLE_OAUTH_CODE_VERIFIER_COOKIE_NAME = "google_code_verifier";
export const GOOGLE_OAUTH_NONCE_COOKIE_NAME = "google_oauth_nonce";
export const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
export const GOOGLE_ACCOUNTS_AUTH_ENDPOINT =
  "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_OID_ENDPOINT =
  "https://accounts.google.com/.well-known/openid-configuration";

export const GOOGLE_ISSUER = "https://accounts.google.com";

export const GITHUB_ISSUER = "https://github.com/login/oauth";
export const GITHUB_API_VERSION = "2026-03-10";
export const GITHUB_OAUTH_STATE_COOKIE_NAME = "github_oauth_state";
export const GITHUB_OAUTH_CODE_VERIFIER_COOKIE_NAME = "github_code_verifier";

export const OAUTH_COOKIE_MAX_AGE_SECONDS = 600;

export const GITHUB_TOKEN_ENDPOINT =
  "https://github.com/login/oauth/access_token";
export const GITHUB_USER_ENDPOINT = "https://api.github.com/user";
export const GITHUB_USER_EMAILS_ENDPOINT = "https://api.github.com/user/emails";
export const GITHUB_AUTHORIZE_ENDPOINT =
  "https://github.com/login/oauth/authorize";

export const PROVIDER_TIMEOUT_MS = 5000;

export const IP_HEADERS = [
  "CF-Connecting-IP",
  "x-vercel-forwarded-for",
  "x-real-ip",
  "x-forwarded-for",
];
