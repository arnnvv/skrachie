export class OAuth2Tokens {
  private data: object;

  constructor(data: object) {
    this.data = data;
  }

  public accessToken(): string {
    if (
      "access_token" in this.data &&
      typeof this.data.access_token === "string"
    ) {
      return this.data.access_token;
    }
    throw new Error("Missing or invalid 'access_token' field");
  }

  public idToken(): string {
    if ("id_token" in this.data && typeof this.data.id_token === "string") {
      return this.data.id_token;
    }
    throw new Error("Missing or invalid field 'id_token'");
  }
}
