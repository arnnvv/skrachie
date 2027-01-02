import { appConfig } from "@/lib/config";
import { encodeBase64urlNoPadding } from "@/lib/encoding";
import { GitHub } from "@/lib/github";
import { Google } from "@/lib/google";

// Used for the OAuth state, PKCE code verifier and OIDC nonce.
export function generateRandomToken() {
  return encodeBase64urlNoPadding(crypto.getRandomValues(new Uint8Array(32)));
}

export const google = new Google(
  appConfig.google.clientId,
  appConfig.google.clientSecret,
  appConfig.google.redirectUrl,
);

export const github = new GitHub(
  appConfig.github.clientId,
  appConfig.github.clientSecret,
  appConfig.github.redirectUrl,
);
