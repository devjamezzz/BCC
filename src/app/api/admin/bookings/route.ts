// GET /api/admin/bookings?location_id&date=YYYY-MM-DD
// Returns bookings for that Bangkok day (joined slot + location), sorted by
// start_at. Admin auth required.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { unauthorized, verifyAdmin } from "@/lib/admin-auth";
import { validateInt, validateISODate } from "@/lib/validation";
import { bangkokDayEndUtc, bangkokDayStartUtc } from "@/lib/datetime";

export const runtime = "nodejs";

interface AdminBookingRow {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  status: string;
  line_user_id: string | null;
  checked_in_at: string | null;
  reminded_at: string | null;
  created_at: string;
  updated_at: string;
  slots: {
    id: number;
    start_at: string;
    end_at: string;
    location_id: number;
    locations: { id: number; name: string } | null;
  } | null;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!(await verifyAdmin(req))) return unauthorized();
  const url = new URL(req.url);

  const locRes = validateInt(url.searchParams.get("location_id"), "location_id");
  if (!locRes.ok) {
    return NextResponse.json({ error: "invalid_input", field: locRes.field, details: locRes.error }, { status: 400 });
  }
  // Accept either ?date=YYYY-MM-DD (single day) OR ?date_from=&date_to= (range).
  const dateParam = url.searchParams.get("date");
  const fromParam = url.searchParams.get("date_from");
  const toParam = url.searchParams.get("date_to");

  let startUtc: string;
  let endUtc: string;
  if (dateParam) {
    const dateRes = validateISODate(dateParam, "date");
    if (!dateRes.ok) {
      return NextResponse.json({ error: "invalid_input", field: dateRes.field, details: dateRes.error }, { status: 400 });
    }
    startUtc = bangkokDayStartUtc(dateRes.value).toISOString();
    endUtc = bangkokDayEndUtc(dateRes.value).toISOString();
  } else if (fromParam && toParam) {
    const fr = validateISODate(fromParam, "date_from");
    const to = validateISODate(toParam, "date_to");
    if (!fr.ok) return NextResponse.json({ error: "invalid_input", field: fr.field, details: fr.error }, { status: 400 });
    if (!to.ok) return NextResponse.json({ error: "invalid_input", field: to.field, details: to.error }, { status: 400 });
    startUtc = bangkokDayStartUtc(fr.value).toISOString();
    endUtc = bangkokDayEndUtc(to.value).toISOString();
  } else {
    return NextResponse.json({ error: "invalid_input", details: "provide either date or date_from+date_to" }, { status: 400 });
  }

  // Filter by joined slots fields: location_id + start_at range.
  // Using foreign-table filters via .eq / .gte on `slots.*` columns.
  const { data, error } = await supabaseAdmin()
    .from("bookings")
    .select(
      "id, employee_id, first_name, last_name, phone, status, line_user_id, checked_in_at, reminded_at, created_at, updated_at, slots!inner(id, start_at, end_at, location_id, locations(id, name))",
    )
    .eq("slots.location_id", locRes.value)
    .gte("slots.start_at", startUtc)
    .lt("slots.start_at", endUtc)
    .order("start_at", { foreignTable: "slots", ascending: true });

  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }

  const rows = (data ?? []) as unknown as AdminBookingRow[];
  const bookings = rows.map((row) => ({
    id: row.id,
    employee_id: row.employee_id,
    first_name: row.first_name,
    last_name: row.last_name,
    phone: row.phone,
    status: row.status,
    line_user_id: row.line_user_id,
    checked_in_at: row.checked_in_at,
    reminded_at: row.reminded_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    slot: row.slots
      ? {
          id: row.slots.id,
          start_at: row.slots.start_at,
          end_at: row.slots.end_at,
          location: row.slots.locations,
        }
      : null,
  }));

  return NextResponse.json({ bookings });
}
