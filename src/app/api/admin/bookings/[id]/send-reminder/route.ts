// POST /api/admin/bookings/:id/send-reminder
// Admin-triggered manual LINE push of the 15-min reminder. Overrides cron's
// "reminded_at" guard so admin can force-resend if the slot is approaching.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { unauthorized, verifyAdmin } from "@/lib/admin-auth";
import { validateInt } from "@/lib/validation";
import { pushMessage } from "@/lib/line";
import { reminderFlex } from "@/lib/flex-messages";

export const runtime = "nodejs";

interface BookingRow {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  line_user_id: string | null;
  status: string;
  slots: {
    start_at: string;
    end_at: string;
    locations: { name: string } | null;
  } | null;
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

  const db = supabaseAdmin();
  const { data, error } = await db
    .from("bookings")
    .select(
      "id, employee_id, first_name, last_name, line_user_id, status, slots(start_at, end_at, locations(name))",
    )
    .eq("id", idRes.value)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const row = data as unknown as BookingRow;
  if (!row.line_user_id) {
    return NextResponse.json({ error: "no_line_user" }, { status: 409 });
  }
  if (!row.slots) {
    return NextResponse.json({ error: "slot_missing" }, { status: 500 });
  }
  if (row.status !== "booked") {
    return NextResponse.json({ error: "not_pending", status: row.status }, { status: 409 });
  }

  const flex = reminderFlex({
    start_at: row.slots.start_at,
    end_at: row.slots.end_at,
    location_name: row.slots.locations?.name ?? "—",
    employee_id: row.employee_id,
    full_name: `${row.first_name} ${row.last_name}`,
  });

  try {
    await pushMessage(row.line_user_id, [flex]);
  } catch (err) {
    return NextResponse.json(
      { error: "push_failed", details: err instanceof Error ? err.message : String(err) },
      { status: 502 },
    );
  }

  await db
    .from("bookings")
    .update({ reminded_at: new Date().toISOString() })
    .eq("id", idRes.value);

  return NextResponse.json({ ok: true });
}
