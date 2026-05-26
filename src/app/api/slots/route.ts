// GET /api/slots?location_id=&date=YYYY-MM-DD
// Returns the day's slots in Bangkok TZ with a `booked` flag derived from
// any active booking (status in booked/checked_in/completed). Public — no auth.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, type Slot } from "@/lib/supabase";
import { validateInt, validateISODate } from "@/lib/validation";
import { bangkokDayEndUtc, bangkokDayStartUtc } from "@/lib/datetime";

export const runtime = "nodejs";

type SlotWithBooked = Slot & { booked: boolean };

// `bookings.slot_id` has a UNIQUE constraint, so PostgREST returns the
// embedded `bookings` as a single object (or null) instead of an array.
// We normalise to "is there an active booking on this slot?" below.
interface EmbeddedBooking {
  id: number;
  status: string;
}

interface SlotRow {
  id: number;
  location_id: number;
  start_at: string;
  end_at: string;
  capacity: number;
  status: Slot["status"];
  created_at: string;
  bookings: EmbeddedBooking | EmbeddedBooking[] | null;
}

const ACTIVE_STATUSES = ["booked", "checked_in", "completed"];

function isActivelyBooked(b: SlotRow["bookings"]): boolean {
  if (!b) return false;
  const list = Array.isArray(b) ? b : [b];
  return list.some((x) => ACTIVE_STATUSES.includes(x.status));
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const url = new URL(req.url);
  const locationIdRaw = url.searchParams.get("location_id");
  const dateRaw = url.searchParams.get("date");

  const locId = validateInt(locationIdRaw, "location_id");
  if (!locId.ok) {
    return NextResponse.json({ error: "invalid_input", field: locId.field, details: locId.error }, { status: 400 });
  }

  const dateRes = validateISODate(dateRaw, "date");
  if (!dateRes.ok) {
    return NextResponse.json({ error: "invalid_input", field: dateRes.field, details: dateRes.error }, { status: 400 });
  }

  const startUtc = bangkokDayStartUtc(dateRes.value).toISOString();
  const endUtc = bangkokDayEndUtc(dateRes.value).toISOString();

  const { data, error } = await supabaseAdmin()
    .from("slots")
    .select(
      "id, location_id, start_at, end_at, capacity, status, created_at, bookings(id, status)",
    )
    .eq("location_id", locId.value)
    .gte("start_at", startUtc)
    .lt("start_at", endUtc)
    .order("start_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }

  const slots: SlotWithBooked[] = ((data ?? []) as SlotRow[]).map((row) => ({
    id: row.id,
    location_id: row.location_id,
    start_at: row.start_at,
    end_at: row.end_at,
    capacity: row.capacity,
    status: row.status,
    created_at: row.created_at,
    booked: isActivelyBooked(row.bookings),
  }));

  return NextResponse.json({ slots });
}
