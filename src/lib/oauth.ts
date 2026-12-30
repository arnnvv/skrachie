import { appConfig } from "./config.js";
import { encodeBase64urlNoPadding } from "./encoding.js";
import { GitHub } from "./github.js";
import { Google } from "./google.js";
import { validateIdToken } from "./token.js";

export function generateState(): string {
  const randomValues = new Uint8Array(32);
  crypto.getRandomValues(randomValues);
  return encodeBase64urlNoPadding(randomValues);
}

export function generateCodeVerifier(): string {
  const randomValues = new Uint8Array(32);
  crypto.getRandomValues(randomValues);
  return encodeBase64urlNoPadding(randomValues);
}

export function generateNonce(): string {
  const randomValues = new Uint8Array(32);
  crypto.getRandomValues(randomValues);
  return encodeBase64urlNoPadding(randomValues);
}

async function validateGoogleIdToken(
  idToken: string,
  nonce: string,
): Promise<object> {
  return validateIdToken(idToken, appConfig.google.clientId, nonce);
}

export const google = new Google(
  appConfig.google.clientId,
  appConfig.google.clientSecret,
  appConfig.google.redirectUrl,
);

google.validateIdToken = validateGoogleIdToken;

export const github = new GitHub(
  appConfig.github.clientId,
  appConfig.github.clientSecret,
  appConfig.github.redirectUrl,
);
