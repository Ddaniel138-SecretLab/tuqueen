import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, REDIS_TOKEN_KEY, redis } from "@/lib/redis";

const MAX_ATTEMPTS = 5;
const BLOCK_SECONDS = 15 * 60;

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const failKey = `fail_login:${ip}`;

    const attempts = (await redis.get<number>(failKey)) || 0;
    if (attempts >= MAX_ATTEMPTS) {
      const ttl = await redis.ttl(failKey);
      const retryAfterMinutes = Math.ceil(Math.max(ttl, 60) / 60);
      return NextResponse.json(
        {
          status: "error",
          code: "TOO_MANY_ATTEMPTS",
          message: `Too many failed login attempts. Try again in ${retryAfterMinutes} minute(s).`,
          retryAfterMinutes,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const inputToken = (body.token || "").trim();

    if (!inputToken) {
      return NextResponse.json(
        {
          status: "error",
          code: "TOKEN_REQUIRED",
          message: "Access token is required.",
        },
        { status: 400 }
      );
    }

    const activeToken = await redis.get<string>(REDIS_TOKEN_KEY);

    if (!activeToken || inputToken !== activeToken) {
      const newAttempts = await redis.incr(failKey);
      if (newAttempts === 1) {
        await redis.expire(failKey, BLOCK_SECONDS);
      }
      const remainingAttempts = Math.max(0, MAX_ATTEMPTS - newAttempts);
      return NextResponse.json(
        {
          status: "error",
          code: "INVALID_TOKEN",
          message:
            remainingAttempts > 0
              ? `Invalid access token. ${remainingAttempts} attempt(s) remaining.`
              : "IP temporarily blocked for 15 minutes due to multiple failed attempts.",
          remainingAttempts,
        },
        { status: 401 }
      );
    }

    await redis.del(failKey);
    const remainingTtl = await redis.ttl(REDIS_TOKEN_KEY);
    const cookieMaxAge = remainingTtl > 0 ? remainingTtl : 30 * 24 * 60 * 60;

    const response = NextResponse.json({
      status: "success",
      message: "Authenticated successfully.",
    });

    response.cookies.set(AUTH_COOKIE_NAME, activeToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: cookieMaxAge,
    });

    return response;
  } catch (error) {
    console.error("Authentication error:", error);
    return NextResponse.json(
      {
        status: "error",
        code: "INTERNAL_SERVER_ERROR",
        message: "Internal authentication service error.",
      },
      { status: 500 }
    );
  }
}