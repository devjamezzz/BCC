// /api/admin/slots
//   GET    ?location_id&date_from&date_to    list slots in range
//   POST   bulk-generate slots in Asia/Bangkok TZ
//   DELETE ?location_id&date_from&date_to    delete slots WITHOUT bookings
// All require admin auth.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, type Slot } from "@/lib/supabase";
import { unauthorized, verifyAdmin } from "@/lib/admin-auth";
import {
  validateInt,
  validateISODate,
  validateTimeHHMM,
} from "@/lib/validation";
import {
  addMinutes,
  bangkokDateTimeToUtc,
  bangkokDayEndUtc,
  bangkokDayStartUtc,
  enumerateDates,
  timeBefore,
  weekdayForBangkokDate,
} from "@/lib/datetime";

export const runtime = "nodejs";

interface GenerateBody {
  location_id?: unknown;
  date_from?: unknown;
  date_to?: unknown;
  weekdays?: unknown;
  start_time?: unknown;
  end_time?: unknown;
  slot_minutes?: unknown;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!(await verifyAdmin(req))) return unauthorized();
  const url = new URL(req.url);
  const locRes = validateInt(url.searchParams.get("location_id"), "location_id");
  if (!locRes.ok) return badInput(locRes.field, locRes.error);
  const fromRes = validateISODate(url.searchParams.get("date_from"), "date_from");
  if (!fromRes.ok) return badInput(fromRes.field, fromRes.error);
  const toRes = validateISODate(url.searchParams.get("date_to"), "date_to");
  if (!toRes.ok) return badInput(toRes.field, toRes.error);

  const startUtc = bangkokDayStartUtc(fromRes.value).toISOString();
  const endUtc = bangkokDayEndUtc(toRes.value).toISOString();

  const { data, error } = await supabaseAdmin()
    .from("slots")
    .select("id, location_id, start_at, end_at, capacity, status, created_at")
    .eq("location_id", locRes.value)
    .gte("start_at", startUtc)
    .lt("start_at", endUtc)
    .order("start_at", { ascending: true });
  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }
  return NextResponse.json({ slots: (data ?? []) as Slot[] });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!(await verifyAdmin(req))) return unauthorized();
  let body: GenerateBody;
  try {
    body = (await req.json()) as GenerateBody;
  } catch {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }

  const params = parseGenerateParams(body);
  if ("error" in params) {
    return NextResponse.json({ error: "invalid_input", ...params.error }, { status: 400 });
  }

  const rows = buildSlotRows(params);
  if (rows.length === 0) {
    return NextResponse.json({ created: 0, skipped_existing: 0 });
  }

  // INSERT ... ON CONFLICT DO NOTHING — supabase-js does this via
  // .upsert({ ignoreDuplicates: true, onConflict: 'location_id,start_at' }).
  // Returned rows are the *inserted* ones; conflicts are silently dropped.
  const { data: insertedRaw, error } = await supabaseAdmin()
    .from("slots")
    .upsert(rows, {
      onConflict: "location_id,start_at",
      ignoreDuplicates: true,
    })
    .select("id");
  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }
  const created = (insertedRaw ?? []).length;
  return NextResponse.json({
    created,
    skipped_existing: rows.length - created,
  });
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  if (!(await verifyAdmin(req))) return unauthorized();
  const url = new URL(req.url);
  const locRes = validateInt(url.searchParams.get("location_id"), "location_id");
  if (!locRes.ok) return badInput(locRes.field, locRes.error);
  const fromRes = validateISODate(url.searchParams.get("date_from"), "date_from");
  if (!fromRes.ok) return badInput(fromRes.field, fromRes.error);
  const toRes = validateISODate(url.searchParams.get("date_to"), "date_to");
  if (!toRes.ok) return badInput(toRes.field, toRes.error);

  const startUtc = bangkokDayStartUtc(fromRes.value).toISOString();
  const endUtc = bangkokDayEndUtc(toRes.value).toISOString();
  const db = supabaseAdmin();

  // Candidate slots in range
  const { data: candidatesRaw, error: lookupErr } = await db
    .from("slots")
    .select("id, bookings(id)")
    .eq("location_id", locRes.value)
    .gte("start_at", startUtc)
    .lt("start_at", endUtc);
  if (lookupErr) {
    return NextResponse.json({ error: "db_error", details: lookupErr.message }, { status: 500 });
  }
  const candidates = (candidatesRaw ?? []) as Array<{
    id: number;
    bookings: Array<{ id: number }> | null;
  }>;
  const deletableIds = candidates
    .filter((row) => !row.bookings || row.bookings.length === 0)
    .map((row) => row.id);
  const skipped = candidates.length - deletableIds.length;

  if (deletableIds.length === 0) {
    return NextResponse.json({ deleted: 0, skipped_with_bookings: skipped });
  }
  const { error: delErr } = await db.from("slots").delete().in("id", deletableIds);
  if (delErr) {
    return NextResponse.json({ error: "db_error", details: delErr.message }, { status: 500 });
  }
  return NextResponse.json({
    deleted: deletableIds.length,
    skipped_with_bookings: skipped,
  });
}

// ---------------------------------------------------------------------------
// Bulk generator
// ---------------------------------------------------------------------------

interface GenerateParams {
  location_id: number;
  date_from: string;
  date_to: string;
  weekdays: number[];
  start_time: string;
  end_time: string;
  slot_minutes: number;
}

interface GenerateError {
  error: { field?: string; details: string };
}

export function parseGenerateParams(body: GenerateBody): GenerateParams | GenerateError {
  const loc = validateInt(body.location_id, "location_id");
  if (!loc.ok) return { error: { field: loc.field, details: loc.error } };
  const from = validateISODate(body.date_from, "date_from");
  if (!from.ok) return { error: { field: from.field, details: from.error } };
  const to = validateISODate(body.date_to, "date_to");
  if (!to.ok) return { error: { field: to.field, details: to.error } };
  if (from.value > to.value) {
    return { error: { details: "date_from must be <= date_to" } };
  }
  const start = validateTimeHHMM(body.start_time, "start_time");
  if (!start.ok) return { error: { field: start.field, details: start.error } };
  const end = validateTimeHHMM(body.end_time, "end_time");
  if (!end.ok) return { error: { field: end.field, details: end.error } };
  if (!timeBefore(start.value, end.value)) {
    return { error: { details: "start_time must be before end_time" } };
  }
  const mins = validateInt(body.slot_minutes, "slot_minutes");
  if (!mins.ok) return { error: { field: mins.field, details: mins.error } };
  if (mins.value > 24 * 60) {
    return { error: { field: "slot_minutes", details: "slot_minutes too large" } };
  }
  if (!Array.isArray(body.weekdays) || body.weekdays.length === 0) {
    return { error: { field: "weekdays", details: "weekdays must be a non-empty number[]" } };
  }
  const weekdays: number[] = [];
  for (const w of body.weekdays) {
    if (!Number.isInteger(w) || (w as number) < 0 || (w as number) > 6) {
      return { error: { field: "weekdays", details: "weekdays entries must be 0..6" } };
    }
    weekdays.push(w as number);
  }
  return {
    location_id: loc.value,
    date_from: from.value,
    date_to: to.value,
    weekdays,
    start_time: start.value,
    end_time: end.value,
    slot_minutes: mins.value,
  };
}

interface SlotInsertRow {
  location_id: number;
  start_at: string;
  end_at: string;
  capacity: number;
  status: "open";
}

export function buildSlotRows(p: GenerateParams): SlotInsertRow[] {
  const rows: SlotInsertRow[] = [];
  const weekdaySet = new Set(p.weekdays);
  for (const dateISO of enumerateDates(p.date_from, p.date_to)) {
    if (!weekdaySet.has(weekdayForBangkokDate(dateISO))) continue;
    const dayStart = bangkokDateTimeToUtc(dateISO, p.start_time);
    const dayEnd = bangkokDateTimeToUtc(dateISO, p.end_time);
    let cursor = dayStart;
    while (cursor.getTime() + p.slot_minutes * 60_000 <= dayEnd.getTime()) {
      const slotEnd = addMinutes(cursor, p.slot_minutes);
      rows.push({
        location_id: p.location_id,
        start_at: cursor.toISOString(),
        end_at: slotEnd.toISOString(),
        capacity: 1,
        status: "open",
      });
      cursor = slotEnd;
    }
  }
  return rows;
}

function badInput(field: string | undefined, details: string): NextResponse {
  return NextResponse.json({ error: "invalid_input", field, details }, { status: 400 });
}
