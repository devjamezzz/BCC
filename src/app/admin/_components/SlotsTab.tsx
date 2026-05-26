"use client";
import { useEffect, useState, useCallback } from "react";
import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  format,
  getDay,
  isSameDay,
  parseISO,
  addMonths,
  subMonths,
} from "date-fns";
import { th } from "date-fns/locale";
import type { Slot, Booking } from "@/lib/supabase";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { ReminderButton } from "./TodayTab";

interface SlotRow extends Slot {
  booking?: BookingDetail | null;
}

interface BookingDetail extends Booking {
  // booking already has all fields we need
}

interface SlotsTabProps {
  locationId: number | null;
}

const WEEKDAY_LABELS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const DAY_CAPACITY = 20;

// Returns cell background class based on booking percentage.
function heatmapBg(pct: number): string {
  if (pct === 0) return "bg-white";
  if (pct <= 25) return "bg-safety-50";
  if (pct <= 50) return "bg-safety-200";
  if (pct <= 75) return "bg-safety-400";
  return "bg-safety-600";
}

function heatmapText(pct: number): string {
  return pct > 75 ? "text-white" : "text-steel-700";
}

export default function SlotsTab({ locationId }: SlotsTabProps) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [slots, setSlots] = useState<SlotRow[]>([]);
  const [bookings, setBookings] = useState<BookingDetail[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const loadData = useCallback(async () => {
    if (!locationId) return;
    setLoading(true);
    const dateFrom = format(startOfMonth(month), "yyyy-MM-dd");
    const dateTo = format(endOfMonth(month), "yyyy-MM-dd");
    try {
      const [sRes, bRes] = await Promise.all([
        fetch(
          `/api/admin/slots?location_id=${locationId}&date_from=${dateFrom}&date_to=${dateTo}`,
          { credentials: "include" },
        ),
        fetch(
          `/api/admin/bookings?location_id=${locationId}&date_from=${dateFrom}&date_to=${dateTo}`,
          { credentials: "include" },
        ),
      ]);
      const sData: unknown = sRes.ok ? await sRes.json() : { slots: [] };
      const bData: unknown = bRes.ok ? await bRes.json() : { bookings: [] };
      setSlots(
        Array.isArray(sData)
          ? (sData as SlotRow[])
          : ((sData as { slots?: SlotRow[] }).slots ?? []),
      );
      setBookings(
        Array.isArray(bData)
          ? (bData as BookingDetail[])
          : ((bData as { bookings?: BookingDetail[] }).bookings ?? []),
      );
    } finally {
      setLoading(false);
    }
  }, [locationId, month]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!locationId) {
    return (
      <p className="text-steel-400 text-sm py-8 text-center">
        กรุณาเลือกสถานที่ก่อน
      </p>
    );
  }

  // Build a map: dateStr → slots for that day.
  const slotsByDay = new Map<string, Slot[]>();
  for (const s of slots) {
    const key = format(parseISO(s.start_at), "yyyy-MM-dd");
    const existing = slotsByDay.get(key) ?? [];
    existing.push(s);
    slotsByDay.set(key, existing);
  }

  // Map slot_id → booking.
  const bookingBySlot = new Map<number, BookingDetail>();
  for (const b of bookings) {
    bookingBySlot.set(b.slot_id, b);
  }

  const days = eachDayOfInterval({
    start: startOfMonth(month),
    end: endOfMonth(month),
  });

  const leadingBlanks = getDay(startOfMonth(month));

  async function toggleBlock(slotId: number, blocked: boolean) {
    await fetch(`/api/admin/slots/${slotId}/block`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blocked }),
    });
    await loadData();
  }

  // Slots + bookings for the selected day modal.
  const modalSlots: SlotRow[] = selectedDay
    ? (slotsByDay.get(format(selectedDay, "yyyy-MM-dd")) ?? []).map((s) => ({
        ...s,
        booking: bookingBySlot.get(s.id) ?? null,
      }))
    : [];

  // Group modal slots by hour for cleaner layout.
  const slotsByHour = new Map<string, SlotRow[]>();
  for (const s of modalSlots) {
    const hour = format(parseISO(s.start_at), "HH:00");
    const arr = slotsByHour.get(hour) ?? [];
    arr.push(s);
    slotsByHour.set(hour, arr);
  }

  const today = new Date();

  return (
    <div className="space-y-4">
      {/* Month navigation */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMonth((m) => subMonths(m, 1))}
          className="w-9 h-9 flex items-center justify-center rounded-xl border border-steel-200 hover:bg-steel-100 text-steel-600 transition"
          aria-label="เดือนก่อน"
        >
          <ChevronLeft size={16} />
        </button>
        <h2 className="flex-1 text-center text-sm font-bold text-steel-800">
          {format(month, "MMMM yyyy", { locale: th })}
        </h2>
        <button
          onClick={() => setMonth((m) => addMonths(m, 1))}
          className="w-9 h-9 flex items-center justify-center rounded-xl border border-steel-200 hover:bg-steel-100 text-steel-600 transition"
          aria-label="เดือนถัดไป"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {loading && (
        <div className="h-64 flex items-center justify-center text-steel-400 text-sm">
          กำลังโหลด…
        </div>
      )}

      {!loading && (
        <div className="bg-white rounded-2xl border border-steel-200 overflow-hidden shadow-soft">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 border-b border-steel-100">
            {WEEKDAY_LABELS.map((d) => (
              <div
                key={d}
                className="text-center text-[10px] font-bold uppercase tracking-wider text-steel-400 py-2"
              >
                {d}
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7">
            {/* Leading blanks */}
            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} className="border-b border-r border-steel-100 h-16 sm:h-20" />
            ))}

            {days.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const daySlots = slotsByDay.get(key) ?? [];
              const totalSlots = daySlots.length;
              const bookedCount = daySlots.filter((s) =>
                bookingBySlot.has(s.id),
              ).length;
              const isSelected = selectedDay && isSameDay(day, selectedDay);
              const isToday = isSameDay(day, today);
              const pct = totalSlots > 0
                ? Math.round((bookedCount / DAY_CAPACITY) * 100)
                : 0;
              const bg = totalSlots > 0 ? heatmapBg(pct) : "bg-white";
              const textCol = totalSlots > 0 ? heatmapText(pct) : "text-steel-700";

              return (
                <button
                  key={key}
                  onClick={() =>
                    setSelectedDay(isSelected ? null : day)
                  }
                  className={`relative border-b border-r border-steel-100 h-16 sm:h-20 p-1 sm:p-1.5 text-left transition focus:outline-none overflow-hidden
                    ${bg}
                    ${isSelected ? "ring-2 ring-inset ring-safety-500" : ""}
                    ${isToday ? "ring-2 ring-inset ring-steel-900" : ""}
                    hover:opacity-80`}
                >
                  <span
                    className={`text-[10px] sm:text-xs font-semibold leading-none ${textCol}`}
                  >
                    {format(day, "d")}
                  </span>
                  {totalSlots > 0 && (
                    <>
                      <span className={`absolute top-1 right-1 text-[9px] sm:text-[10px] font-bold ${textCol} opacity-80`}>
                        {bookedCount}/{DAY_CAPACITY}
                      </span>
                      {/* Bottom bar */}
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/10">
                        <div
                          className="h-full bg-safety-600 opacity-60"
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Heatmap legend */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] text-steel-500 font-medium">% จอง:</span>
        {[
          { label: "0%", bg: "bg-white border border-steel-200" },
          { label: "1–25%", bg: "bg-safety-50" },
          { label: "26–50%", bg: "bg-safety-200" },
          { label: "51–75%", bg: "bg-safety-400" },
          { label: "76–100%", bg: "bg-safety-600" },
        ].map(({ label, bg }) => (
          <div key={label} className="flex items-center gap-1">
            <div className={`w-3.5 h-3.5 rounded ${bg}`} />
            <span className="text-[11px] text-steel-500">{label}</span>
          </div>
        ))}
      </div>

      {/* Day modal */}
      {selectedDay && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-steel-900/50">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[80vh] flex flex-col shadow-lift animate-fade-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-steel-100">
              <h3 className="font-bold text-steel-900">
                {format(selectedDay, "d MMMM yyyy", { locale: th })}
              </h3>
              <button
                onClick={() => setSelectedDay(null)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-steel-100 text-steel-500 transition"
              >
                <X size={16} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 px-5 py-3">
              {modalSlots.length === 0 ? (
                <p className="text-sm text-steel-400 py-4 text-center">
                  ไม่มีสล็อตในวันนี้
                </p>
              ) : (
                <div className="space-y-4">
                  {Array.from(slotsByHour.entries()).map(([hour, hourSlots]) => (
                    <div key={hour}>
                      <p className="text-xs font-bold text-steel-500 uppercase mb-2">{hour}</p>
                      <div className="space-y-1.5">
                        {hourSlots.map((s) => {
                          const startFmt = format(parseISO(s.start_at), "HH:mm");
                          const endFmt = format(parseISO(s.end_at), "HH:mm");
                          const b = s.booking;
                          const isBlocked = s.status === "blocked";

                          return (
                            <div
                              key={s.id}
                              className={`flex items-center gap-2 p-2.5 rounded-xl border ${
                                isBlocked
                                  ? "bg-steel-50 border-steel-200 opacity-60"
                                  : b
                                    ? "bg-green-50 border-green-200"
                                    : "bg-white border-steel-200"
                              }`}
                            >
                              <div className="text-[11px] font-bold text-steel-700 w-20 shrink-0">
                                {startFmt} – {endFmt}
                              </div>
                              <div className="flex-1 min-w-0 text-xs text-steel-600">
                                {b ? (
                                  <span
                                    className="font-semibold text-steel-800"
                                    title={`${b.first_name} ${b.last_name} (${b.employee_id})`}
                                  >
                                    {b.first_name} {b.last_name}
                                    <span className="font-normal text-steel-500 ml-1">
                                      {b.employee_id}
                                    </span>
                                  </span>
                                ) : isBlocked ? (
                                  <span className="italic text-steel-400">บล็อก</span>
                                ) : (
                                  <span className="text-steel-400">ว่าง</span>
                                )}
                              </div>
                              {/* Reminder button — only for booked bookings with line_user_id */}
                              {b && b.status === "booked" && (
                                <ReminderButton
                                  bookingId={b.id}
                                  hasLine={!!b.line_user_id}
                                  onSent={loadData}
                                />
                              )}
                              <button
                                onClick={() => toggleBlock(s.id, !isBlocked)}
                                className={`shrink-0 text-[11px] font-semibold px-2 py-1 rounded-lg transition ${
                                  isBlocked
                                    ? "bg-steel-200 text-steel-600 hover:bg-steel-300"
                                    : "bg-steel-100 text-steel-600 hover:bg-steel-200"
                                }`}
                              >
                                {isBlocked ? "ปลด" : "บล็อก"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
