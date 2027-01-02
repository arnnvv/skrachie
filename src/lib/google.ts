import {
  GOOGLE_ACCOUNTS_AUTH_ENDPOINT,
  GOOGLE_TOKEN_ENDPOINT,
} from "@/lib/constants";
import { OAuth2Client } from "@/lib/oauth-client";

export class Google {
  private client: OAuth2Client;

  constructor(clientId: string, clientSecret: string, redirectURI: string) {
    this.client = new OAuth2Client(clientId, clientSecret, redirectURI);
  }

  async createAuthorizationURL(
    state: string,
    codeVerifier: string,
    nonce: string,
    scopes: string[],
  ) {
    const url = await this.client.createAuthorizationURLWithPKCE(
      GOOGLE_ACCOUNTS_AUTH_ENDPOINT,
      state,
      codeVerifier,
      scopes,
    );
    url.searchParams.set("nonce", nonce);
    return url;
  }

  async validateAuthorizationCode(code: string, codeVerifier: string) {
    return this.client.validateAuthorizationCode(
      GOOGLE_TOKEN_ENDPOINT,
      code,
      codeVerifier,
    );
  }
}
