import { createClient, SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

let _admin: SupabaseClient | null = null;
let _anon: SupabaseClient | null = null;

/** Server-side client with service role (bypasses RLS). Never import in a client component. */
export function supabaseAdmin(): SupabaseClient {
  if (!service) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  if (!_admin) {
    _admin = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _admin;
}

/** Anonymous client for public reads. Safe in browser. */
export function supabasePublic(): SupabaseClient {
  if (!_anon) {
    _anon = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _anon;
}

// ---------------------------------------------------------------------------
// Domain types
// ---------------------------------------------------------------------------

export interface Location {
  id: number;
  name: string;
  address: string | null;
  active: boolean;
  created_at: string;
}

export type SlotStatus = "open" | "blocked" | "full";

export interface Slot {
  id: number;
  location_id: number;
  start_at: string;
  end_at: string;
  capacity: number;
  status: SlotStatus;
  created_at: string;
}

export type BookingStatus =
  | "booked"
  | "checked_in"
  | "completed"
  | "no_show"
  | "cancelled";

export interface Booking {
  id: number;
  slot_id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  line_user_id: string | null;
  status: BookingStatus;
  checked_in_at: string | null;
  reminded_at: string | null;
  created_at: string;
  updated_at: string;
}
