import {
  GITHUB_API_VERSION,
  GITHUB_AUTHORIZE_ENDPOINT,
  GITHUB_TOKEN_ENDPOINT,
  GITHUB_USER_EMAILS_ENDPOINT,
  GITHUB_USER_ENDPOINT,
  PROVIDER_TIMEOUT_MS,
} from "@/lib/constants";
import { OAuth2Client } from "@/lib/oauth-client";
import type { OAuth2Tokens } from "@/lib/oauth-token";

export class GitHub {
  private client: OAuth2Client;

  constructor(clientId: string, clientSecret: string, redirectURI: string) {
    this.client = new OAuth2Client(clientId, clientSecret, redirectURI);
  }

  public async createAuthorizationURLWithPKCE(
    state: string,
    codeVerifier: string,
    scopes: string[],
  ): Promise<URL> {
    return this.client.createAuthorizationURLWithPKCE(
      GITHUB_AUTHORIZE_ENDPOINT,
      state,
      codeVerifier,
      scopes,
    );
  }

  public async validateAuthorizationCode(
    code: string,
    codeVerifier: string,
  ): Promise<OAuth2Tokens> {
    return this.client.validateAuthorizationCode(
      GITHUB_TOKEN_ENDPOINT,
      code,
      codeVerifier,
    );
  }

  public async getUser(accessToken: string): Promise<GitHubUser> {
    const response = await fetch(GITHUB_USER_ENDPOINT, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "arnnvv",
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
      },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error("Failed to fetch GitHub user");
    }
    return response.json();
  }

  public async getEmails(accessToken: string): Promise<GitHubEmail[]> {
    const response = await fetch(GITHUB_USER_EMAILS_ENDPOINT, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "arnnvv",
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
      },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error("Failed to fetch GitHub emails");
    }
    return response.json();
  }
}

interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string;
}

export interface GitHubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}
