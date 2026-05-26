"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { format, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import { createClient } from "@supabase/supabase-js";
import { Loader2, Send } from "lucide-react";
import type { Booking } from "@/lib/supabase";
import { showToast } from "./Toast";

// Booking as returned by GET /api/admin/bookings with joined slot + location.
interface BookingRow extends Booking {
  slot: {
    start_at: string;
    end_at: string;
    location: { name: string } | null;
  } | null;
}

interface TodayTabProps {
  locationId: number | null;
}

const DAY_CAPACITY = 20;

function fmtTime(iso: string): string {
  return format(parseISO(iso), "HH:mm", { locale: th });
}

function nowBkk(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));
}

function classifyBookings(rows: BookingRow[]) {
  const now = nowBkk();
  const active: BookingRow[] = [];
  const upcoming: BookingRow[] = [];
  const noShow: BookingRow[] = [];

  for (const b of rows) {
    if (!b.slot) continue;
    const start = new Date(new Date(b.slot.start_at).toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));
    const end = new Date(new Date(b.slot.end_at).toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));

    if (b.status === "checked_in" && now >= start && now <= end) {
      active.push(b);
    } else if (b.status === "booked" && start > now) {
      upcoming.push(b);
    } else if (
      b.status === "booked" &&
      now > new Date(start.getTime() + 5 * 60_000)
    ) {
      noShow.push(b);
    }
  }

  upcoming.sort((a, b) =>
    a.slot!.start_at.localeCompare(b.slot!.start_at),
  );

  return { active, upcoming: upcoming.slice(0, 3), noShow };
}

// ---------------------------------------------------------------------------
// StatsStrip — derived from already-fetched rows.
// ---------------------------------------------------------------------------
interface StatsStripProps {
  rows: BookingRow[];
}

function StatsStrip({ rows }: StatsStripProps) {
  const checkedIn = rows.filter((r) => r.status === "checked_in").length;
  const waiting = rows.filter((r) => r.status === "booked").length;
  const noShowCount = rows.filter((r) => r.status === "no_show").length;
  const completed = rows.filter((r) => r.status === "completed").length;
  const total = rows.length;
  const pct = Math.round((total / DAY_CAPACITY) * 100);

  return (
    <div className="space-y-3">
      {/* Big booked counter + progress */}
      <div className="bg-white border border-steel-200 rounded-2xl p-4 shadow-soft">
        <div className="flex items-end gap-2 mb-2">
          <span className="text-3xl font-extrabold text-steel-900 leading-none">
            {total}
          </span>
          <span className="text-base font-semibold text-steel-400 leading-none mb-0.5">
            / {DAY_CAPACITY}
          </span>
          <span className="ml-auto text-sm font-semibold text-steel-500">
            {pct}%
          </span>
        </div>
        <p className="text-xs text-steel-500 mb-2">จองวันนี้</p>
        {/* Progress bar */}
        <div className="h-2 bg-steel-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              pct >= 76
                ? "bg-safety-600"
                : pct >= 51
                  ? "bg-safety-400"
                  : pct >= 26
                    ? "bg-safety-200"
                    : "bg-safety-100"
            }`}
            style={{ width: `${Math.min(pct, 100)}%` }}
          />
        </div>
      </div>

      {/* 4 mini stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="bg-green-50 border border-green-200 rounded-xl px-3 py-2.5">
          <p className="text-[11px] font-semibold text-green-700 mb-0.5">เช็คอินแล้ว</p>
          <p className="text-xl font-extrabold text-green-800">{checkedIn}</p>
        </div>
        <div className="bg-caution-50 border border-caution-200 rounded-xl px-3 py-2.5">
          <p className="text-[11px] font-semibold text-caution-700 mb-0.5">รอเช็คอิน</p>
          <p className="text-xl font-extrabold text-caution-800">{waiting}</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
          <p className="text-[11px] font-semibold text-red-700 mb-0.5">No-show</p>
          <p className="text-xl font-extrabold text-red-800">{noShowCount}</p>
        </div>
        <div className="bg-steel-100 border border-steel-200 rounded-xl px-3 py-2.5">
          <p className="text-[11px] font-semibold text-steel-600 mb-0.5">เสร็จสิ้น</p>
          <p className="text-xl font-extrabold text-steel-800">{completed}</p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ReminderButton
// ---------------------------------------------------------------------------
interface ReminderButtonProps {
  bookingId: number;
  hasLine: boolean;
  onSent: () => void;
}

export function ReminderButton({ bookingId, hasLine, onSent }: ReminderButtonProps) {
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}/send-reminder`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        showToast("ส่ง reminder สำเร็จ", "success");
        onSent();
      } else {
        const data: unknown = await res.json().catch(() => ({}));
        const msg =
          data && typeof data === "object" && "error" in data
            ? String((data as Record<string, unknown>).error)
            : "ผิดพลาด";
        showToast(`ส่งไม่สำเร็จ: ${msg}`, "error");
      }
    } catch {
      showToast("ไม่สามารถเชื่อมต่อได้", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={send}
      disabled={!hasLine || busy}
      title={!hasLine ? "ไม่มี LINE user id" : "ส่ง reminder ตอนนี้"}
      className="shrink-0 flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition
        bg-steel-100 text-steel-600 hover:bg-steel-200 disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {busy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
      <span className="hidden sm:inline">Reminder</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Column
// ---------------------------------------------------------------------------
interface ColumnProps {
  title: string;
  dot: string;
  rows: BookingRow[];
  action?: "checkin" | "noshow";
  onAction: (id: number, kind: "checkin" | "noshow") => Promise<void>;
  onRefresh: () => void;
}

function Column({ title, dot, rows, action, onAction, onRefresh }: ColumnProps) {
  const [busy, setBusy] = useState<number | null>(null);

  async function handle(id: number, kind: "checkin" | "noshow") {
    setBusy(id);
    await onAction(id, kind);
    setBusy(null);
  }

  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2 mb-3">
        <span className={`w-2.5 h-2.5 rounded-full ${dot}`} />
        <h3 className="text-sm font-bold text-steel-700">{title}</h3>
        <span className="ml-auto text-xs font-semibold text-steel-400">
          {rows.length}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-steel-400 py-4 text-center">ไม่มีรายการ</p>
      ) : (
        <div className="space-y-2">
          {rows.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-xl border border-steel-200 px-3.5 py-3 space-y-2 shadow-soft"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-steel-900 truncate">
                    {b.first_name} {b.last_name}
                  </p>
                  <p className="text-xs text-steel-500">
                    รหัส {b.employee_id} · {b.phone}
                  </p>
                  {b.slot && (
                    <p className="text-xs text-steel-400">
                      {fmtTime(b.slot.start_at)} – {fmtTime(b.slot.end_at)}
                    </p>
                  )}
                </div>
                <ReminderButton
                  bookingId={b.id}
                  hasLine={!!b.line_user_id}
                  onSent={onRefresh}
                />
              </div>

              {action === "checkin" && (
                <button
                  onClick={() => handle(b.id, "checkin")}
                  disabled={busy === b.id}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white rounded-lg transition active:scale-95"
                >
                  {busy === b.id ? "กำลังบันทึก…" : "✓ Check-in"}
                </button>
              )}

              {action === "noshow" && (
                <button
                  onClick={() => handle(b.id, "noshow")}
                  disabled={busy === b.id}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold bg-red-50 border border-red-200 hover:bg-red-100 disabled:opacity-60 text-red-700 rounded-lg transition active:scale-95"
                >
                  {busy === b.id ? "กำลังบันทึก…" : "❌ No-show"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// TodayTab
// ---------------------------------------------------------------------------
export default function TodayTab({ locationId }: TodayTabProps) {
  const [rows, setRows] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const today = format(new Date(), "yyyy-MM-dd");

  const load = useCallback(async () => {
    if (!locationId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/bookings?location_id=${locationId}&date=${today}`,
        { credentials: "include" },
      );
      if (res.ok) {
        const data: unknown = await res.json();
        const list = Array.isArray(data)
          ? (data as BookingRow[])
          : ((data as { bookings?: BookingRow[] }).bookings ?? []);
        setRows(list);
      }
    } finally {
      setLoading(false);
    }
  }, [locationId, today]);

  useEffect(() => {
    void load();
    intervalRef.current = setInterval(() => void load(), 30_000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [load]);

  useEffect(() => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnon) return;

    const sb = createClient(supabaseUrl, supabaseAnon);
    const channel = sb
      .channel("today-bookings")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => void load(),
      )
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, [load]);

  async function handleAction(
    id: number,
    kind: "checkin" | "noshow",
  ): Promise<void> {
    const endpoint =
      kind === "checkin"
        ? `/api/admin/bookings/${id}/checkin`
        : `/api/admin/bookings/${id}/no-show`;
    await fetch(endpoint, {
      method: "POST",
      credentials: "include",
    });
    await load();
  }

  if (!locationId) {
    return (
      <p className="text-steel-400 text-sm py-8 text-center">
        กรุณาเลือกสถานที่ก่อน
      </p>
    );
  }

  const { active, upcoming, noShow } = classifyBookings(rows);

  return (
    <div className="space-y-4">
      {/* Stats strip — always shown, updates with polling */}
      <StatsStrip rows={rows} />

      {loading && rows.length === 0 && (
        <div className="flex gap-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex-1 h-32 animate-pulse rounded-xl bg-steel-200"
            />
          ))}
        </div>
      )}

      {(!loading || rows.length > 0) && (
        <div className="flex flex-col sm:flex-row gap-4">
          <Column
            title="กำลังเรียน"
            dot="bg-green-500"
            rows={active}
            onAction={handleAction}
            onRefresh={load}
          />
          <Column
            title="คิวถัดไป"
            dot="bg-yellow-400"
            rows={upcoming}
            action="checkin"
            onAction={handleAction}
            onRefresh={load}
          />
          <Column
            title="No-show"
            dot="bg-red-500"
            rows={noShow}
            action="noshow"
            onAction={handleAction}
            onRefresh={load}
          />
        </div>
      )}

      <p className="text-[11px] text-steel-400 text-right">
        รีเฟรชอัตโนมัติทุก 30 วิ
      </p>
    </div>
  );
}
