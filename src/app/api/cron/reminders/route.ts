// GET /api/cron/reminders
// Iterates bookings whose start_at is 14..16 minutes from now and pushes a
// 15-min LINE reminder. Marks reminded_at to prevent double-sending.
//
// If CRON_SECRET is set, require Authorization: Bearer <secret>.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { pushMessage } from "@/lib/line";
import { reminderFlex } from "@/lib/flex-messages";

export const runtime = "nodejs";

interface ReminderRow {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  line_user_id: string | null;
  slots: {
    start_at: string;
    end_at: string;
    locations: { name: string } | null;
  } | null;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  const now = Date.now();
  const windowStart = new Date(now + 14 * 60_000).toISOString();
  const windowEnd = new Date(now + 16 * 60_000).toISOString();

  const { data, error } = await supabaseAdmin()
    .from("bookings")
    .select(
      "id, employee_id, first_name, last_name, line_user_id, slots!inner(start_at, end_at, locations(name))",
    )
    .eq("status", "booked")
    .is("reminded_at", null)
    .not("line_user_id", "is", null)
    .gte("slots.start_at", windowStart)
    .lte("slots.start_at", windowEnd);

  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }

  const rows = (data ?? []) as unknown as ReminderRow[];
  let pushed = 0;
  let errors = 0;

  for (const row of rows) {
    if (!row.line_user_id || !row.slots) {
      errors++;
      continue;
    }
    try {
      await pushMessage(row.line_user_id, [
        reminderFlex({
          start_at: row.slots.start_at,
          end_at: row.slots.end_at,
          location_name: row.slots.locations?.name ?? "",
          employee_id: row.employee_id,
          full_name: `${row.first_name} ${row.last_name}`,
        }),
      ]);
      const { error: updErr } = await supabaseAdmin()
        .from("bookings")
        .update({ reminded_at: new Date().toISOString() })
        .eq("id", row.id);
      if (updErr) {
        errors++;
        continue;
      }
      pushed++;
    } catch {
      errors++;
    }
  }

  return NextResponse.json({ pushed, errors });
}
