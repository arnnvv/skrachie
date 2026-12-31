import { encodeBase64urlNoPadding } from "@/lib/encoding";
import {
  createOAuth2Request,
  encodeBasicCredentials,
  sendTokenRequest,
} from "@/lib/oauth-req";
import type { OAuth2Tokens } from "@/lib/oauth-token";
import { sha256 } from "@/lib/sha";

async function createS256CodeChallenge(codeVerifier: string): Promise<string> {
  const codeChallengeBytes = await sha256(
    new TextEncoder().encode(codeVerifier),
  );
  return encodeBase64urlNoPadding(codeChallengeBytes);
}

export class OAuth2Client {
  private clientId: string;
  private clientPassword: string;
  private redirectURI: string;

  constructor(clientId: string, clientPassword: string, redirectURI: string) {
    this.clientId = clientId;
    this.clientPassword = clientPassword;
    this.redirectURI = redirectURI;
  }

  public async createAuthorizationURLWithPKCE(
    authorizationEndpoint: string,
    state: string,
    codeVerifier: string,
    scopes: string[],
  ): Promise<URL> {
    const url = new URL(authorizationEndpoint);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("redirect_uri", this.redirectURI);
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set(
      "code_challenge",
      await createS256CodeChallenge(codeVerifier),
    );
    url.searchParams.set("scope", scopes.join(" "));
    return url;
  }

  public async validateAuthorizationCode(
    tokenEndpoint: string,
    code: string,
    codeVerifier: string,
  ): Promise<OAuth2Tokens> {
    const body = new URLSearchParams();
    body.set("grant_type", "authorization_code");
    body.set("code", code);
    body.set("redirect_uri", this.redirectURI);
    body.set("code_verifier", codeVerifier);
    const request = createOAuth2Request(tokenEndpoint, body);
    const encodedCredentials = encodeBasicCredentials(
      this.clientId,
      this.clientPassword,
    );
    request.headers.set("Authorization", `Basic ${encodedCredentials}`);
    return sendTokenRequest(request);
  }
}
