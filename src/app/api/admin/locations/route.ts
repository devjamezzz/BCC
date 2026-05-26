// /api/admin/locations
//   GET    list all (including inactive)
//   POST   create { name, address? }
//   PATCH  toggle { id, active }
// All require admin auth.

import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin, type Location } from "@/lib/supabase";
import { unauthorized, verifyAdmin } from "@/lib/admin-auth";
import { validateInt } from "@/lib/validation";

export const runtime = "nodejs";

interface CreateBody {
  name?: unknown;
  address?: unknown;
}
interface PatchBody {
  id?: unknown;
  active?: unknown;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!(await verifyAdmin(req))) return unauthorized();
  const { data, error } = await supabaseAdmin()
    .from("locations")
    .select("id, name, address, active, created_at")
    .order("id", { ascending: true });
  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }
  return NextResponse.json({ locations: (data ?? []) as Location[] });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!(await verifyAdmin(req))) return unauthorized();
  let body: CreateBody;
  try {
    body = (await req.json()) as CreateBody;
  } catch {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  if (typeof body.name !== "string" || !body.name.trim()) {
    return NextResponse.json({ error: "invalid_input", field: "name" }, { status: 400 });
  }
  const address = typeof body.address === "string" ? body.address.trim() : null;

  const { data, error } = await supabaseAdmin()
    .from("locations")
    .insert({ name: body.name.trim(), address })
    .select("id, name, address, active, created_at")
    .single();
  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }
  return NextResponse.json({ location: data as Location }, { status: 201 });
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  if (!(await verifyAdmin(req))) return unauthorized();
  let body: PatchBody;
  try {
    body = (await req.json()) as PatchBody;
  } catch {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  const idRes = validateInt(body.id, "id");
  if (!idRes.ok) {
    return NextResponse.json({ error: "invalid_input", field: idRes.field }, { status: 400 });
  }
  if (typeof body.active !== "boolean") {
    return NextResponse.json({ error: "invalid_input", field: "active" }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin()
    .from("locations")
    .update({ active: body.active })
    .eq("id", idRes.value)
    .select("id, name, address, active, created_at")
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ location: data as Location });
}
