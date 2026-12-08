import { Redis } from "@upstash/redis";

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

export const REDIS_TOKEN_KEY = "webapp_token";
export const AUTH_COOKIE_NAME = "banking_session_token";

export async function isValidSessionToken(token?: string): Promise<boolean> {
  if (!token) return false;
  try {
    const activeToken = await redis.get<string>(REDIS_TOKEN_KEY);
    return Boolean(activeToken && token === activeToken);
  } catch (error) {
    console.error("Redis verify error:", error);
    return false;
  }
}