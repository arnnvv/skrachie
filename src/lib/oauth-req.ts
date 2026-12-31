import { PROVIDER_TIMEOUT_MS } from "@/lib/constants";
import { encodeBase64 } from "@/lib/encoding";
import { OAuth2Tokens } from "@/lib/oauth-token";

export function createOAuth2Request(
  endpoint: string,
  body: URLSearchParams,
): Request {
  const bodyBytes = new TextEncoder().encode(body.toString());
  const request = new Request(endpoint, {
    method: "POST",
    body: bodyBytes,
  });
  request.headers.set("Content-Type", "application/x-www-form-urlencoded");
  request.headers.set("Accept", "application/json");
  request.headers.set("User-Agent", "arnnvv");
  request.headers.set("Content-Length", bodyBytes.byteLength.toString());
  return request;
}

export function encodeBasicCredentials(
  username: string,
  password: string,
): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  return encodeBase64(bytes);
}

export async function sendTokenRequest(
  request: Request,
): Promise<OAuth2Tokens> {
  let response: Response;
  try {
    response = await fetch(request, {
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  } catch {
    throw new Error("Failed to send request");
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error("Failed to parse response body");
  }
  if (typeof data !== "object" || data === null) {
    throw new Error("Unexpected response body data");
  }
  if ("error" in data && typeof data.error === "string") {
    throw new Error(`OAuth request error: ${data.error}`);
  }
  return new OAuth2Tokens(data);
}
