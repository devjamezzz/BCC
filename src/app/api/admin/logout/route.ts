// POST /api/admin/logout — clears the admin session cookie.

import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE } from "@/lib/admin-auth";

export const runtime = "nodejs";

function cookieDomain(req: NextRequest): string | undefined {
  const explicit = process.env.COOKIE_DOMAIN;
  if (explicit) return explicit;
  const host = req.headers.get("host") ?? "";
  const bare = host.split(":")[0].toLowerCase();
  if (!bare || bare === "localhost" || /^[\d.]+$/.test(bare)) return undefined;
  return bare.startsWith("www.") ? bare.slice(4) : bare;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
    domain: cookieDomain(req),
  });
  return res;
}
