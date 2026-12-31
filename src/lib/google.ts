import {
  GOOGLE_ACCOUNTS_AUTH_ENDPOINT,
  GOOGLE_TOKEN_ENDPOINT,
} from "./constants.js";
import { OAuth2Client } from "./oauth-client.js";
import type { OAuth2Tokens } from "./oauth-token.js";

export class Google {
  private client: OAuth2Client;
  public validateIdToken!: (idToken: string, nonce: string) => Promise<object>;

  constructor(clientId: string, clientSecret: string, redirectURI: string) {
    this.client = new OAuth2Client(clientId, clientSecret, redirectURI);
  }

  public async createAuthorizationURL(
    state: string,
    codeVerifier: string,
    nonce: string,
    scopes: string[],
  ): Promise<URL> {
    const url = await this.client.createAuthorizationURLWithPKCE(
      GOOGLE_ACCOUNTS_AUTH_ENDPOINT,
      state,
      codeVerifier,
      scopes,
    );
    url.searchParams.set("nonce", nonce);
    return url;
  }

  public async validateAuthorizationCode(
    code: string,
    codeVerifier: string,
  ): Promise<OAuth2Tokens> {
    const tokens = await this.client.validateAuthorizationCode(
      GOOGLE_TOKEN_ENDPOINT,
      code,
      codeVerifier,
    );
    return tokens;
  }
}
