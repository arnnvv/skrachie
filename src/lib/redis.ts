import { Redis } from "@upstash/redis";
import { appConfig } from "./config.js";

export const redis = new Redis({
  url: appConfig.redis.url,
  token: appConfig.redis.token,
});
