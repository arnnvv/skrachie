import { getClientIp } from "@/lib/ip";
import { limitGetRequests, limitPostRequests } from "@/lib/rate-limit";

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
