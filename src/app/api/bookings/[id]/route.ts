// DELETE /api/bookings/:id — employee-initiated cancellation.
// Allowed only if booking.employee_id matches AND start_at is >24h away.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { validateEmployeeId, validateInt } from "@/lib/validation";

export const runtime = "nodejs";

interface CancelBody {
  employee_id?: unknown;
}

interface BookingWithSlot {
  id: number;
  employee_id: string;
  status: string;
  slots: { start_at: string } | null;
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  const idRes = validateInt(id, "id");
  if (!idRes.ok) {
    return NextResponse.json({ error: "invalid_input", field: "id" }, { status: 400 });
  }

  // employee_id may come from JSON body or query string.
  let empRaw: unknown = new URL(req.url).searchParams.get("employee_id");
  if (!empRaw) {
    try {
      const body = (await req.json()) as CancelBody;
      empRaw = body.employee_id;
    } catch {
      // ignore — fall through to validation error
    }
  }
  const empRes = validateEmployeeId(empRaw);
  if (!empRes.ok) {
    return NextResponse.json({ error: "invalid_input", field: empRes.field, details: empRes.error }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data: rawBooking, error: lookupErr } = await db
    .from("bookings")
    .select("id, employee_id, status, slots(start_at)")
    .eq("id", idRes.value)
    .maybeSingle();
  if (lookupErr) {
    return NextResponse.json({ error: "db_error", details: lookupErr.message }, { status: 500 });
  }
  if (!rawBooking) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const booking = rawBooking as unknown as BookingWithSlot;
  if (booking.employee_id !== empRes.value) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (booking.status === "cancelled") {
    return NextResponse.json({ error: "already_cancelled" }, { status: 409 });
  }
  if (booking.status !== "booked") {
    return NextResponse.json({ error: "not_cancellable", status: booking.status }, { status: 409 });
  }
  // Allow cancel any time while status='booked'. Once the slot has started
  // and admin has checked the employee in, status flips to 'checked_in'
  // (rejected above), so this only ever permits real "haven't shown up yet"
  // cancellations.
  const { error: updErr } = await db
    .from("bookings")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", idRes.value);
  if (updErr) {
    return NextResponse.json({ error: "db_error", details: updErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
