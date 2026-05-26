// GET /api/bookings/lookup?employee_id=NNNNNN
// Returns the employee's current active booking (status in
// booked/checked_in/completed) so the LIFF "my booking" view can render.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { validateEmployeeId } from "@/lib/validation";

export const runtime = "nodejs";

interface BookingLookupRow {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  status: string;
  checked_in_at: string | null;
  created_at: string;
  slots: {
    id: number;
    start_at: string;
    end_at: string;
    locations: { id: number; name: string } | null;
  } | null;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const url = new URL(req.url);
  const empRaw = url.searchParams.get("employee_id");
  const lineRaw = url.searchParams.get("line_user_id");

  let query = supabaseAdmin()
    .from("bookings")
    .select(
      "id, employee_id, first_name, last_name, phone, status, checked_in_at, created_at, slots(id, start_at, end_at, locations(id, name))",
    )
    .in("status", ["booked", "checked_in", "completed"]);

  if (empRaw) {
    const empRes = validateEmployeeId(empRaw);
    if (!empRes.ok) {
      return NextResponse.json(
        { error: "invalid_input", field: empRes.field, details: empRes.error },
        { status: 400 },
      );
    }
    query = query.eq("employee_id", empRes.value);
  } else if (lineRaw) {
    query = query.eq("line_user_id", lineRaw);
  } else {
    return NextResponse.json(
      { error: "invalid_input", details: "employee_id or line_user_id required" },
      { status: 400 },
    );
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const row = data as unknown as BookingLookupRow;
  return NextResponse.json({
    booking: {
      id: row.id,
      employee_id: row.employee_id,
      first_name: row.first_name,
      last_name: row.last_name,
      phone: row.phone,
      status: row.status,
      checked_in_at: row.checked_in_at,
      created_at: row.created_at,
      slot: row.slots
        ? {
            id: row.slots.id,
            start_at: row.slots.start_at,
            end_at: row.slots.end_at,
            location: row.slots.locations,
          }
        : null,
    },
  });
}
