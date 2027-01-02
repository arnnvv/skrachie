import { IP_HEADERS } from "@/lib/constants";

export function getClientIp(requestHeaders: Headers): string | null {
  for (const header of IP_HEADERS) {
    const value = requestHeaders.get(header);
    if (value) {
      if (header === "x-forwarded-for") {
        return value.split(",")[0]?.trim() || null;
      }
      return value.trim();
    }
  }
  return null;
}
