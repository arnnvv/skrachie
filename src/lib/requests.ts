import { getClientIp } from "./ip.js";
import { limitGetRequests, limitPostRequests } from "./rate-limit.js";

export async function globalGETRateLimit(request: Request): Promise<boolean> {
  const clientIP = getClientIp(request.headers);
  if (clientIP === null) return true;

  return limitGetRequests(clientIP);
}

export async function globalPOSTRateLimit(request: Request): Promise<boolean> {
  const clientIP = getClientIp(request.headers);
  if (clientIP === null) return true;

  return limitPostRequests(clientIP);
}
