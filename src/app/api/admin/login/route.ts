// POST /api/admin/login  { password }  → sets admin_session cookie
// POST /api/admin/logout                → clears cookie

import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  signAdminSession,
} from "@/lib/admin-auth";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

const _limiter = createRateLimiter(5, 15 * 60 * 1000);
const SESSION_MAX_AGE = 12 * 60 * 60; // 12 hours, in seconds

// Derive the apex domain so the cookie is shared between root and www.
// Without this, root vs www are different cookie scopes and login breaks
// when the user enters via the non-canonical host.
function cookieDomain(req: NextRequest): string | undefined {
  const explicit = process.env.COOKIE_DOMAIN;
  if (explicit) return explicit;
  const host = req.headers.get("host") ?? "";
  const bare = host.split(":")[0].toLowerCase();
  if (!bare || bare === "localhost" || /^[\d.]+$/.test(bare)) return undefined;
  return bare.startsWith("www.") ? bare.slice(4) : bare;
}

interface LoginBody {
  password?: unknown;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const ip = getClientIp(req);
  const rl = _limiter.check(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "rate_limited", retry_after_ms: rl.retryAfterMs },
      { status: 429 },
    );
  }

  let body: LoginBody;
  try {
    body = (await req.json()) as LoginBody;
  } catch {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  if (typeof body.password !== "string" || !body.password) {
    return NextResponse.json({ error: "invalid_input", field: "password" }, { status: 400 });
  }

  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return NextResponse.json({ error: "not_configured" }, { status: 500 });
  }

  if (body.password !== expected) {
    return NextResponse.json({ error: "invalid_password" }, { status: 401 });
  }

  _limiter.reset(ip);

  const token = signAdminSession("admin");
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
    domain: cookieDomain(req),
  });
  return res;
}
