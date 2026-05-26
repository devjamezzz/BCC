// POST /api/bookings — create a booking from the LIFF wizard.
// Public endpoint, rate-limited per IP.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  validateEmployeeId,
  validateInt,
  validateName,
  validatePhone,
} from "@/lib/validation";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";
import { pushMessage } from "@/lib/line";
import { bookingConfirmedFlex } from "@/lib/flex-messages";
import {
  bangkokDateString,
  bangkokTimeString,
} from "@/lib/datetime";

export const runtime = "nodejs";

const _limiter = createRateLimiter(5, 60_000);

interface BookingBody {
  slot_id: unknown;
  employee_id: unknown;
  first_name: unknown;
  last_name: unknown;
  phone: unknown;
  line_user_id?: unknown;
}

interface SlotJoined {
  id: number;
  start_at: string;
  end_at: string;
  status: string;
  location_id: number;
  locations: { id: number; name: string } | null;
}

interface ExistingBookingJoined {
  id: number;
  slot_id: number;
  slots: {
    start_at: string;
    end_at: string;
    locations: { name: string } | null;
  } | null;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const ip = getClientIp(req);
  const rl = _limiter.check(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "rate_limited", retry_after_ms: rl.retryAfterMs },
      { status: 429 },
    );
  }

  let body: BookingBody;
  try {
    body = (await req.json()) as BookingBody;
  } catch {
    return NextResponse.json({ error: "invalid_input", details: "body must be JSON" }, { status: 400 });
  }

  const slotIdRes = validateInt(body.slot_id, "slot_id");
  if (!slotIdRes.ok) return inputError(slotIdRes.field, slotIdRes.error);

  const empRes = validateEmployeeId(body.employee_id);
  if (!empRes.ok) return inputError(empRes.field, empRes.error);

  const firstRes = validateName(body.first_name, "first_name");
  if (!firstRes.ok) return inputError(firstRes.field, firstRes.error);

  const lastRes = validateName(body.last_name, "last_name");
  if (!lastRes.ok) return inputError(lastRes.field, lastRes.error);

  const phoneRes = validatePhone(body.phone);
  if (!phoneRes.ok) return inputError(phoneRes.field, phoneRes.error);

  let lineUserId: string | null = null;
  if (typeof body.line_user_id === "string" && body.line_user_id.trim()) {
    lineUserId = body.line_user_id.trim();
  }

  const db = supabaseAdmin();

  const { data: slotRaw, error: slotErr } = await db
    .from("slots")
    .select("id, start_at, end_at, status, location_id, locations(id, name)")
    .eq("id", slotIdRes.value)
    .maybeSingle();

  if (slotErr) {
    return NextResponse.json({ error: "db_error", details: slotErr.message }, { status: 500 });
  }
  if (!slotRaw) {
    return NextResponse.json({ error: "slot_not_found" }, { status: 404 });
  }

  const slot = slotRaw as unknown as SlotJoined;
  if (slot.status !== "open") {
    return NextResponse.json({ error: "slot_not_open", status: slot.status }, { status: 409 });
  }
  if (new Date(slot.start_at).getTime() <= Date.now()) {
    return NextResponse.json({ error: "slot_in_past" }, { status: 409 });
  }

  const { data: inserted, error: insErr } = await db
    .from("bookings")
    .insert({
      slot_id: slotIdRes.value,
      employee_id: empRes.value,
      first_name: firstRes.value,
      last_name: lastRes.value,
      phone: phoneRes.value,
      line_user_id: lineUserId,
      status: "booked",
    })
    .select("id")
    .single();

  if (insErr) {
    if (insErr.code === "23505") {
      const msg = insErr.message ?? "";
      if (msg.includes("bookings_active_employee_uniq")) {
        return duplicateEmployeeResponse(db, empRes.value);
      }
      // Default → slot already booked
      return NextResponse.json({ error: "slot_taken" }, { status: 409 });
    }
    return NextResponse.json({ error: "db_error", details: insErr.message }, { status: 500 });
  }

  const slotLocationName = slot.locations?.name ?? "";

  // Best-effort LINE push — do NOT block on failure.
  if (lineUserId && process.env.LINE_CHANNEL_ACCESS_TOKEN) {
    try {
      await pushMessage(lineUserId, [
        bookingConfirmedFlex({
          start_at: slot.start_at,
          end_at: slot.end_at,
          location_name: slotLocationName,
          employee_id: empRes.value,
          full_name: `${firstRes.value} ${lastRes.value}`,
        }),
      ]);
    } catch {
      // Silent — confirmation is non-critical.
    }
  }

  return NextResponse.json(
    {
      id: inserted.id,
      slot: {
        start_at: slot.start_at,
        end_at: slot.end_at,
        location_name: slotLocationName,
      },
    },
    { status: 201 },
  );
}

function inputError(field: string | undefined, details: string): NextResponse {
  return NextResponse.json({ error: "invalid_input", field, details }, { status: 400 });
}

async function duplicateEmployeeResponse(
  db: ReturnType<typeof supabaseAdmin>,
  employeeId: string,
): Promise<NextResponse> {
  const { data: existingRaw } = await db
    .from("bookings")
    .select("id, slot_id, slots(start_at, end_at, locations(name))")
    .eq("employee_id", employeeId)
    .in("status", ["booked", "checked_in", "completed"])
    .maybeSingle();

  const existing = existingRaw as unknown as ExistingBookingJoined | null;
  if (!existing || !existing.slots) {
    return NextResponse.json({ error: "employee_already_booked" }, { status: 409 });
  }
  return NextResponse.json(
    {
      error: "employee_already_booked",
      existing: {
        date: bangkokDateString(existing.slots.start_at),
        time: bangkokTimeString(existing.slots.start_at),
        location_name: existing.slots.locations?.name ?? "",
      },
    },
    { status: 409 },
  );
}
