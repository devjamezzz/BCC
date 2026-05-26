import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// Steerable mock: per-test we set what each .from(table) chain resolves to.
// ---------------------------------------------------------------------------

interface ChainResult {
  data: unknown;
  error: { code?: string; message: string } | null;
}

interface InsertCapture {
  table: string;
  values: Record<string, unknown>;
}

let slotResult: ChainResult;
let insertResult: ChainResult;
let existingBookingResult: ChainResult;
const inserts: InsertCapture[] = [];
let bookingsCallCount = 0;

function buildChain(table: string) {
  // Track which bookings call we're on:
  //   1st bookings call → insert (uses .single())
  //   2nd bookings call → duplicate-lookup (uses .maybeSingle())
  let isInsertCall = false;
  if (table === "bookings") {
    bookingsCallCount++;
    isInsertCall = bookingsCallCount === 1;
  }

  const chain: Record<string, unknown> = {};
  const noop = () => chain;
  chain.select = noop;
  chain.eq = noop;
  chain.in = noop;
  chain.gte = noop;
  chain.lt = noop;
  chain.order = noop;
  chain.is = noop;
  chain.not = noop;
  chain.update = noop;
  chain.delete = noop;
  chain.maybeSingle = () => {
    if (table === "slots") return Promise.resolve(slotResult);
    if (table === "bookings" && !isInsertCall) return Promise.resolve(existingBookingResult);
    return Promise.resolve({ data: null, error: null });
  };
  chain.single = () => Promise.resolve(insertResult);
  chain.insert = (values: Record<string, unknown>) => {
    inserts.push({ table, values });
    return chain;
  };
  return chain;
}

vi.mock("@/lib/supabase", () => ({
  supabaseAdmin: () => ({ from: (table: string) => buildChain(table) }),
}));

vi.mock("@/lib/line", () => ({
  pushMessage: vi.fn().mockResolvedValue(new Response("ok")),
}));

// Import AFTER mocks
import { POST } from "./route";

function makeReq(body: Record<string, unknown>): NextRequest {
  return new NextRequest("http://test/api/bookings", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "1.1.1.1" },
    body: JSON.stringify(body),
  });
}

const baseBody = {
  slot_id: 42,
  employee_id: "123456",
  first_name: "สม",
  last_name: "ใจ",
  phone: "0812345678",
};

beforeEach(() => {
  inserts.length = 0;
  bookingsCallCount = 0;
  // Unique IP per test so the rate-limiter (5/min) doesn't bleed across tests.
  slotResult = {
    data: {
      id: 42,
      start_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      end_at: new Date(Date.now() + 24 * 60 * 60 * 1000 + 15 * 60_000).toISOString(),
      status: "open",
      location_id: 1,
      locations: { id: 1, name: "กรุงเทพ" },
    },
    error: null,
  };
  insertResult = { data: { id: 99 }, error: null };
  existingBookingResult = { data: null, error: null };
});

describe("POST /api/bookings", () => {
  it("creates a booking on the happy path", async () => {
    const req = new NextRequest("http://test/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify(baseBody),
    });
    const res = await POST(req);
    expect(res.status).toBe(201);
    const json = (await res.json()) as { id: number; slot: { location_name: string } };
    expect(json.id).toBe(99);
    expect(json.slot.location_name).toBe("กรุงเทพ");

    expect(inserts).toHaveLength(1);
    expect(inserts[0].table).toBe("bookings");
    expect(inserts[0].values.employee_id).toBe("123456");
    expect(inserts[0].values.status).toBe("booked");
  });

  it("returns 409 slot_taken on unique violation without employee constraint name", async () => {
    insertResult = {
      data: null,
      error: { code: "23505", message: 'duplicate key value violates unique constraint "bookings_slot_id_key"' },
    };
    const req = makeReq(baseBody);
    // Use distinct IP via headers to avoid rate-limit collision
    const reqWithIp = new NextRequest("http://test/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.2" },
      body: JSON.stringify(baseBody),
    });
    const res = await POST(reqWithIp);
    expect(res.status).toBe(409);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe("slot_taken");
  });

  it("returns 409 employee_already_booked with existing slot info", async () => {
    insertResult = {
      data: null,
      error: { code: "23505", message: 'duplicate key value violates unique constraint "bookings_active_employee_uniq"' },
    };
    // After insert fails, the route looks up the existing booking — the
    // 2nd .from('bookings') call returns existingBookingResult.
    existingBookingResult = {
      data: {
        id: 5,
        slot_id: 7,
        slots: {
          start_at: "2026-06-01T02:00:00.000Z",
          end_at: "2026-06-01T02:15:00.000Z",
          locations: { name: "โรงงานฉะเชิงเทรา" },
        },
      },
      error: null,
    };
    const req = new NextRequest("http://test/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.3" },
      body: JSON.stringify(baseBody),
    });
    const res = await POST(req);
    expect(res.status).toBe(409);
    const json = (await res.json()) as {
      error: string;
      existing: { date: string; time: string; location_name: string };
    };
    expect(json.error).toBe("employee_already_booked");
    expect(json.existing.location_name).toBe("โรงงานฉะเชิงเทรา");
    expect(json.existing.date).toBe("2026-06-01");
    expect(json.existing.time).toBe("09:00"); // 02:00Z → 09:00 Bangkok
  });

  it("rejects invalid employee_id with 400", async () => {
    const req = new NextRequest("http://test/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.4" },
      body: JSON.stringify({ ...baseBody, employee_id: "abc" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string; field: string };
    expect(json.error).toBe("invalid_input");
    expect(json.field).toBe("employee_id");
  });

  it("rejects past slots with 409 slot_in_past", async () => {
    slotResult = {
      data: {
        id: 42,
        start_at: new Date(Date.now() - 60 * 60_000).toISOString(),
        end_at: new Date(Date.now() - 45 * 60_000).toISOString(),
        status: "open",
        location_id: 1,
        locations: { id: 1, name: "กรุงเทพ" },
      },
      error: null,
    };
    const req = new NextRequest("http://test/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.5" },
      body: JSON.stringify(baseBody),
    });
    const res = await POST(req);
    expect(res.status).toBe(409);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe("slot_in_past");
  });
});
