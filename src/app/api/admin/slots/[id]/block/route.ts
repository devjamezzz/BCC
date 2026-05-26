// POST /api/admin/slots/:id/block { blocked: boolean }
// Toggles slot status between 'open' and 'blocked'. Admin auth required.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, type Slot } from "@/lib/supabase";
import { unauthorized, verifyAdmin } from "@/lib/admin-auth";
import { validateInt } from "@/lib/validation";

export const runtime = "nodejs";

interface BlockBody {
  blocked?: unknown;
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  if (!(await verifyAdmin(req))) return unauthorized();
  const { id } = await ctx.params;
  const idRes = validateInt(id, "id");
  if (!idRes.ok) {
    return NextResponse.json({ error: "invalid_input", field: "id" }, { status: 400 });
  }

  let body: BlockBody;
  try {
    body = (await req.json()) as BlockBody;
  } catch {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  if (typeof body.blocked !== "boolean") {
    return NextResponse.json({ error: "invalid_input", field: "blocked" }, { status: 400 });
  }
  const nextStatus: Slot["status"] = body.blocked ? "blocked" : "open";

  const { data, error } = await supabaseAdmin()
    .from("slots")
    .update({ status: nextStatus })
    .eq("id", idRes.value)
    .select("id, location_id, start_at, end_at, capacity, status, created_at")
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ slot: data as Slot });
}
