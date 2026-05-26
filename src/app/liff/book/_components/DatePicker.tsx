"use client";
import { useState, useCallback } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  addMonths,
  isSameDay,
  isBefore,
  startOfDay,
  getDay,
} from "date-fns";
import { th } from "date-fns/locale";
import { clsx } from "clsx";

interface SlotAvailability {
  date: string; // YYYY-MM-DD
  hasAvailable: boolean;
}

interface DatePickerProps {
  locationId: number;
  onSelect: (date: Date) => void;
}

const WEEKDAY_LABELS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

export function DatePicker({ locationId, onSelect }: DatePickerProps) {
  const today = startOfDay(new Date());
  const [monthOffset, setMonthOffset] = useState(0);
  const [selected, setSelected] = useState<Date | null>(null);
  // Cache: date string → has available
  const [availability, setAvailability] = useState<
    Record<string, boolean | "loading">
  >({});

  const currentMonth = addMonths(today, monthOffset);
  const firstDay = startOfMonth(currentMonth);
  const lastDay = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: firstDay, end: lastDay });

  // Pad from Sunday
  const startPad = getDay(firstDay); // 0=Sun

  const fetchDay = useCallback(
    async (date: Date) => {
      const key = format(date, "yyyy-MM-dd");
      if (availability[key] !== undefined) return;

      setAvailability((prev) => ({ ...prev, [key]: "loading" }));
      try {
        const res = await fetch(
          `/api/slots?location_id=${locationId}&date=${key}`
        );
        if (!res.ok) throw new Error("fetch failed");
        const data = (await res.json()) as {
          slots: Array<{ status: string; booked: boolean }>;
        };
        const hasAvailable = data.slots.some(
          (s) => s.status === "open" && !s.booked
        );
        setAvailability((prev) => ({ ...prev, [key]: hasAvailable }));
      } catch {
        setAvailability((prev) => ({ ...prev, [key]: false }));
      }
    },
    [locationId, availability]
  );

  const handleDayClick = (day: Date) => {
    if (isBefore(day, today)) return;
    setSelected(day);
    onSelect(day);
    void fetchDay(day);
  };

  return (
    <div className="space-y-3">
      {/* Month nav */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonthOffset((o) => Math.max(0, o - 1))}
          disabled={monthOffset === 0}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-steel-600 hover:bg-steel-100 disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="เดือนก่อนหน้า"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <p className="font-semibold text-steel-900 text-sm">
          {format(currentMonth, "LLLL yyyy", { locale: th })}
        </p>
        <button
          type="button"
          onClick={() => setMonthOffset((o) => Math.min(3, o + 1))}
          disabled={monthOffset === 3}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-steel-600 hover:bg-steel-100 disabled:opacity-30 disabled:cursor-not-allowed"
          aria-label="เดือนถัดไป"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAY_LABELS.map((d) => (
          <div
            key={d}
            className="text-center text-[11px] font-semibold text-steel-400 py-1"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-1">
        {/* Leading empty cells */}
        {Array.from({ length: startPad }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const isPast = isBefore(day, today);
          const isSelected = selected ? isSameDay(day, selected) : false;
          const avail = availability[key];

          return (
            <button
              key={key}
              type="button"
              onClick={() => handleDayClick(day)}
              onFocus={() => { if (!isPast) void fetchDay(day); }}
              disabled={isPast}
              className={clsx(
                "aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-medium transition-colors",
                isPast && "text-steel-300 cursor-not-allowed",
                !isPast && !isSelected && "text-steel-700 hover:bg-safety-50 hover:text-safety-700",
                isSelected && "bg-safety-500 text-white",
              )}
              aria-label={format(day, "d LLLL yyyy", { locale: th })}
              aria-pressed={isSelected}
            >
              <span>{format(day, "d")}</span>
              {/* Availability dot */}
              {!isPast && avail !== undefined && avail !== "loading" && (
                <span
                  className={clsx(
                    "mt-0.5 w-1 h-1 rounded-full",
                    avail
                      ? isSelected
                        ? "bg-white"
                        : "bg-safety-500"
                      : "bg-steel-300"
                  )}
                  aria-hidden="true"
                />
              )}
              {!isPast && avail === "loading" && (
                <span className="mt-0.5 w-1 h-1 rounded-full bg-caution-400 animate-pulse" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 pt-1">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-safety-500" aria-hidden="true" />
          <span className="text-xs text-steel-500">มีคิวว่าง</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-steel-300" aria-hidden="true" />
          <span className="text-xs text-steel-500">เต็ม / ไม่มีคิว</span>
        </div>
      </div>
    </div>
  );
}
