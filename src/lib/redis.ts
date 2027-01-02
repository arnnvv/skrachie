import { Redis } from "@upstash/redis";

import { appConfig } from "@/lib/config";

export const redis = new Redis({
  url: appConfig.redis.url,
  token: appConfig.redis.token,
});
