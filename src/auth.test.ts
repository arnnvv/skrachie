import { beforeEach, expect, it, vi } from "vitest";

for (const name of [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "REDIS_REST_TOKEN",
]) {
  vi.stubEnv(name, "test");
}
for (const name of [
  "GOOGLE_REDIRECT_URL",
  "GITHUB_REDIRECT_URL",
  "REDIS_REST_URL",
]) {
  vi.stubEnv(name, "https://app.test");
}
vi.stubEnv("DATABASE_URL", "postgres://u:p@127.0.0.1:1/d");
for (const name of [
  "DB_POOL_MAX",
  "DB_IDLE_TIMEOUT_MS",
  "DB_CONNECTION_TIMEOUT_MS",
  "RATE_LIMIT_GET_LIMIT",
  "RATE_LIMIT_GET_WINDOW_SECONDS",
  "RATE_LIMIT_POST_LIMIT",
  "RATE_LIMIT_POST_WINDOW_SECONDS",
]) {
  vi.stubEnv(name, "1");
}

const { handle } = await import("@/app");
const { db } = await import("@/lib/db");

const DAY = 24 * 60 * 60 * 1000;
const RSA = {
  name: "RSASSA-PKCS1-v1_5",
  modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]),
  hash: "SHA-256",
};
const keys = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"]);
const jwk = await crypto.subtle.exportKey("jwk", keys.publicKey);

const query = vi.fn();
db.query = query as unknown as typeof db.query;

let publishedKid: string;
let signingKid: string;
let claims: Record<string, unknown>;

async function idToken(): Promise<string> {
  const data = [{ kid: signingKid }, claims]
    .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
    .join(".");
  const signature = await crypto.subtle.sign(
    RSA.name,
    keys.privateKey,
    new TextEncoder().encode(data),
  );
  return `${data}.${Buffer.from(signature).toString("base64url")}`;
}

vi.stubGlobal("fetch", async (input: string | URL | Request) => {
  const url = input instanceof Request ? input.url : input.toString();
  if (url.startsWith("https://app.test")) return Response.json({ result: 1 });
  if (url.endsWith("openid-configuration")) {
    return Response.json({ jwks_uri: "https://keys.test" });
  }
  if (url.startsWith("https://keys.test")) {
    return Response.json({ keys: [{ ...jwk, kid: publishedKid }] });
  }
  if (url === "https://api.github.com/user") {
    return Response.json({ id: 5, login: "a", name: null, avatar_url: "p" });
  }
  if (url === "https://api.github.com/user/emails") {
    return Response.json([
      { email: "a@test.com", primary: true, verified: true },
    ]);
  }
  return Response.json({ access_token: "t", id_token: await idToken() });
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  publishedKid = signingKid = "key-1";
  claims = {
    iss: "https://accounts.google.com",
    aud: "test",
    exp: Date.now() / 1000 + 600,
    nonce: "n",
    sub: "g1",
    email: "a@test.com",
    email_verified: true,
    name: "A",
    picture: "p",
  };
  query.mockReset().mockResolvedValue({ rowCount: 1, rows: [{ id: 1 }] });
});

const COOKIES = {
  google: "google_oauth_state=s; google_code_verifier=v; google_oauth_nonce=n",
  github: "github_oauth_state=s; github_code_verifier=v",
};

const ISSUERS = {
  google: "https://accounts.google.com",
  github: "https://github.com/login/oauth",
};

function callback(provider: "google" | "github", search = "code=c&state=s") {
  return handle(
    new Request(`https://app.test/login/${provider}/callback?${search}`, {
      headers: { cookie: COOKIES[provider] },
    }),
  );
}

const hasSession = (response: Response) =>
  response.headers.getSetCookie().some((c) => /^session=[^;]/.test(c));

const emailTaken = () => Object.assign(new Error("dup"), { code: "23505" });

for (const provider of ["google", "github"] as const) {
  it(`signs in with ${provider}`, async () => {
    const response = await callback(provider);
    expect(response.headers.get("location")).toBe("/");
    expect(hasSession(response)).toBe(true);
  });

  it(`refuses a ${provider} sign-in whose email has another account`, async () => {
    query.mockRejectedValue(emailTaken());
    const response = await callback(provider);
    expect(response.status).toBe(409);
    expect(hasSession(response)).toBe(false);
  });

  it(`goes home when ${provider} sign-in is cancelled`, async () => {
    const response = await callback(provider, "error=access_denied&state=s");
    expect(response.headers.get("location")).toBe("/");
    expect(hasSession(response)).toBe(false);
  });

  it(`checks the issuer when ${provider} sends one`, async () => {
    const search = "code=c&state=s&iss=";
    const good = await callback(provider, search + ISSUERS[provider]);
    expect(hasSession(good)).toBe(true);
    const bad = await callback(provider, `${search}https://evil.test`);
    expect(bad.status).toBe(400);
    expect(hasSession(bad)).toBe(false);
  });

  it(`keeps a newer tab's ${provider} cookies on a state mismatch`, async () => {
    const response = await callback(provider, "code=c&state=old");
    expect(response.status).toBe(400);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
}

it("refuses an unverified Google email before touching the database", async () => {
  claims.email_verified = false;
  const response = await callback("google");
  expect(response.status).toBe(400);
  expect(query).not.toHaveBeenCalled();
});

it.each([
  ["issuer", { iss: "https://evil.test" }],
  ["audience", { aud: "other" }],
  ["expiry", { exp: 1 }],
  ["nonce", { nonce: "other" }],
])("rejects an ID token with a bad %s", async (_, bad) => {
  Object.assign(claims, bad);
  const response = await callback("google");
  expect(response.status).toBe(500);
  expect(query).not.toHaveBeenCalled();
});

it("accepts a Google profile without a name or picture", async () => {
  delete claims.name;
  delete claims.picture;
  expect(hasSession(await callback("google"))).toBe(true);
  expect(query.mock.calls[0][1]).toEqual([
    "g1",
    "a@test.com",
    "a@test.com",
    "",
  ]);
});

it("refetches Google's keys when the signing key is unknown", async () => {
  await callback("google");
  publishedKid = signingKid = "key-2";
  expect(hasSession(await callback("google"))).toBe(true);
});

it("retries once when two first sign-ins collide", async () => {
  query.mockRejectedValueOnce(emailTaken());
  expect(hasSession(await callback("google"))).toBe(true);
});

it.each([
  ["renews for 30 days", 10, 30],
  ["never renews past 90 days from sign-in", 80, 10],
  ["does not renew a token without a sign-in time", null, 1],
])("%s", async (_, signedInDaysAgo, expectedDays) => {
  const token =
    signedInDaysAgo === null ? "t" : `t.${Date.now() - signedInDaysAgo * DAY}`;
  query.mockResolvedValue({
    rowCount: 1,
    rows: [{ expires_at: new Date(Date.now() + DAY), google_id: "g1" }],
  });
  const response = await handle(
    new Request("https://app.test/api/me", {
      headers: { cookie: `session=${token}` },
    }),
  );
  const [cookie] = response.headers.getSetCookie();
  const expires = Date.parse(cookie.split("Expires=")[1]);
  expect(cookie.startsWith(`session=${token};`)).toBe(true);
  expect((expires - Date.now()) / DAY).toBeCloseTo(expectedDays, 2);
});

it("issues session tokens that carry the sign-in time", async () => {
  const cookies = (await callback("google")).headers.getSetCookie();
  const session = cookies.find((c) => c.startsWith("session="));
  const signedInAt = Number(session?.split(";")[0].split(".")[1]);
  expect(Math.abs(Date.now() - signedInAt)).toBeLessThan(5000);
});
