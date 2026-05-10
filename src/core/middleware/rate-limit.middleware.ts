import rateLimit from "express-rate-limit";
import type { Request, Response } from "express";

const defaultMessage = {
  success: false,
  message: "Too many requests, please try again later",
  errors: [],
};

/**
 * General API rate limiter.
 * 100 requests per 15 minutes for authenticated routes.
 * Applied globally; webhook routes bypass this with their own limiters.
 */
export const rateLimitMiddleware = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: defaultMessage,
  // Skip rate limiting for webhooks — they have dedicated limiters
  skip: (req: Request) => {
    const path = req.path;
    return path.startsWith("/api/webhook") || path.startsWith("/api/telegram/webhook");
  },
});

/**
 * Stricter rate limiter for authentication endpoints.
 * 5 login/register attempts per 15 minutes per IP.
 * Prevents brute-force and credential stuffing attacks.
 */
export const authRateLimitMiddleware = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts, please try again later",
    errors: [],
  },
  // Only apply to auth routes
  skip: (req: Request) => {
    const method = req.method.toUpperCase();
    const path = req.path;
    // Allow GET /health and other non-auth paths even if mounted under /api/auth
    if (path === "/api/auth/login" || path === "/api/auth/register") {
      return false;
    }
    // If this middleware is mounted specifically on auth routes,
    // we don't need to skip anything. The skip here is defensive.
    return true;
  },
});

/**
 * Webhook-specific rate limiter.
 * 30 requests per minute per IP.
 * Meta and Telegram can send bursts; this allows reasonable throughput
 * while preventing abuse or runaway loops.
 */
export const webhookRateLimitMiddleware = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: defaultMessage,
  // Trust proxy so rate limits work behind load balancers
  keyGenerator: (req: Request) => {
    return (req.ip ?? req.socket.remoteAddress ?? "unknown") as string;
  },
});
