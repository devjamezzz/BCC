// Single-tenant admin auth for VR Safety Training booking.
//
// Two paths:
//   1) Session cookie `admin_session` (HMAC signed via ADMIN_SESSION_SECRET)
//      issued by POST /api/admin/login. This is the normal admin flow.
//   2) Header `x-admin-password` matches env ADMIN_PASSWORD (fallback for
//      tools/curl when there is no cookie yet).
//
// admin_users is a future-extension table; today we only check env.
// scrypt hashing helper is kept so we can move to DB-backed admins later
// without changing the API surface.

import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";

const _pwLimiter = createRateLimiter(5, 15 * 60 * 1000);

export interface AdminIdentity {
  mode: "password" | "session";
  username?: string;
}

export const ADMIN_SESSION_COOKIE = "admin_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function sessionSecret(): string {
  const s =
    process.env.ADMIN_SESSION_SECRET ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    "";
  if (!s) throw new Error("ADMIN_SESSION_SECRET (or service role key) required");
  return s;
}

export function signAdminSession(username: string): string {
  const payload = { u: username, exp: Date.now() + SESSION_TTL_MS };
  const json = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", sessionSecret())
    .update(json)
    .digest("base64url");
  return `${json}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string,
): { username: string } | null {
  try {
    const [json, sig] = token.split(".");
    if (!json || !sig) return null;
    const expected = crypto
      .createHmac("sha256", sessionSecret())
      .update(json)
      .digest("base64url");
    if (
      sig.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    ) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(json, "base64url").toString());
    if (typeof payload?.exp !== "number" || payload.exp < Date.now()) {
      return null;
    }
    return { username: String(payload.u) };
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [algo, saltHex, hashHex] = stored.split("$");
    if (algo !== "scrypt" || !saltHex || !hashHex) return false;
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");
    const computed = crypto.scryptSync(password, salt, expected.length);
    return crypto.timingSafeEqual(expected, computed);
  } catch {
    return false;
  }
}

export async function verifyAdmin(
  req: NextRequest,
): Promise<AdminIdentity | null> {
  const cookie = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (cookie) {
    const decoded = verifyAdminSessionToken(cookie);
    if (decoded) return { mode: "session", username: decoded.username };
  }

  const pw = req.headers.get("x-admin-password");
  if (pw) {
    const ip = getClientIp(req);
    const { allowed } = _pwLimiter.check(ip);
    if (!allowed) return null;
    if (process.env.ADMIN_PASSWORD && pw === process.env.ADMIN_PASSWORD) {
      _pwLimiter.reset(ip);
      return { mode: "password" };
    }
  }

  return null;
}

export function unauthorized(extra?: Record<string, unknown>): NextResponse {
  return NextResponse.json(
    { error: "unauthorized", ...(extra ?? {}) },
    { status: 401 },
  );
}
