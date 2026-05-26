// POST /api/admin/bookings/:id/checkin — admin marks booking checked_in.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { unauthorized, verifyAdmin } from "@/lib/admin-auth";
import { validateInt } from "@/lib/validation";

export const runtime = "nodejs";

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

  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin()
    .from("bookings")
    .update({ status: "checked_in", checked_in_at: now, updated_at: now })
    .eq("id", idRes.value)
    .select("id, status, checked_in_at")
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ booking: data });
}
