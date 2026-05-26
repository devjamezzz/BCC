// GET /api/locations — public list of active locations for the LIFF picker.

import { NextResponse } from "next/server";
import { supabaseAdmin, type Location } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  const { data, error } = await supabaseAdmin()
    .from("locations")
    .select("id, name, address, active, created_at")
    .eq("active", true)
    .order("id", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "db_error", details: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ locations: (data ?? []) as Location[] });
}
