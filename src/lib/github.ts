import {
  GITHUB_API_VERSION,
  GITHUB_AUTHORIZE_ENDPOINT,
  GITHUB_TOKEN_ENDPOINT,
  GITHUB_USER_EMAILS_ENDPOINT,
  GITHUB_USER_ENDPOINT,
  PROVIDER_TIMEOUT_MS,
} from "@/lib/constants";
import { OAuth2Client } from "@/lib/oauth-client";

export class GitHub {
  private client: OAuth2Client;

  constructor(clientId: string, clientSecret: string, redirectURI: string) {
    this.client = new OAuth2Client(clientId, clientSecret, redirectURI);
  }

  async createAuthorizationURLWithPKCE(
    state: string,
    codeVerifier: string,
    scopes: string[],
  ) {
    return this.client.createAuthorizationURLWithPKCE(
      GITHUB_AUTHORIZE_ENDPOINT,
      state,
      codeVerifier,
      scopes,
    );
  }

  async validateAuthorizationCode(code: string, codeVerifier: string) {
    return this.client.validateAuthorizationCode(
      GITHUB_TOKEN_ENDPOINT,
      code,
      codeVerifier,
    );
  }

  async getUser(accessToken: string): Promise<GitHubUser> {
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

  async getEmails(accessToken: string): Promise<GitHubEmail[]> {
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

interface GitHubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}
