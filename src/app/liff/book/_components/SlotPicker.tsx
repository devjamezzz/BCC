"use client";
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import { toZonedTime } from "date-fns-tz";
import { clsx } from "clsx";

const TZ = "Asia/Bangkok";

interface ApiSlot {
  id: number;
  start_at: string;
  end_at: string;
  status: string;
  booked: boolean;
}

interface SlotPickerProps {
  locationId: number;
  date: Date;
  onSelect: (slot: ApiSlot) => void;
}

export function SlotPicker({ locationId, date, onSelect }: SlotPickerProps) {
  const [slots, setSlots] = useState<ApiSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const dateStr = format(date, "yyyy-MM-dd");

  useEffect(() => {
    setLoading(true);
    setSelectedId(null);
    fetch(`/api/slots?location_id=${locationId}&date=${dateStr}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("โหลดคิวไม่สำเร็จ");
        const data = (await res.json()) as { slots: ApiSlot[] };
        setSlots(data.slots);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
      })
      .finally(() => setLoading(false));
  }, [locationId, dateStr]);

  if (loading) {
    return (
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="h-12 rounded-lg bg-steel-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="text-center py-8 text-steel-400 text-sm">
        ไม่มีคิวในวันนี้
      </div>
    );
  }

  const formatTime = (iso: string): string => {
    const bkk = toZonedTime(new Date(iso), TZ);
    return format(bkk, "HH:mm", { locale: th });
  };

  const isDisabled = (slot: ApiSlot): boolean =>
    slot.booked || slot.status !== "open";

  return (
    <div className="space-y-4">
      <p className="text-xs text-steel-500">
        วันที่ {format(date, "d LLLL yyyy", { locale: th })} —{" "}
        {slots.filter((s) => !isDisabled(s)).length} คิวว่าง
      </p>
      <div className="grid grid-cols-4 gap-2">
        {slots.map((slot) => {
          const disabled = isDisabled(slot);
          const active = selectedId === slot.id;
          return (
            <button
              key={slot.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                setSelectedId(slot.id);
                onSelect(slot);
              }}
              aria-pressed={active}
              aria-disabled={disabled}
              className={clsx(
                "h-12 rounded-lg text-xs font-semibold transition-colors border-2",
                disabled &&
                  "border-steel-200 bg-steel-100 text-steel-400 cursor-not-allowed line-through",
                !disabled &&
                  !active &&
                  "border-steel-200 bg-white text-steel-700 hover:border-safety-400 hover:bg-safety-50",
                active &&
                  "border-safety-500 bg-safety-500 text-white"
              )}
            >
              {formatTime(slot.start_at)}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-steel-400 flex items-center gap-1.5">
        <span className="w-3 h-3 rounded border-2 border-steel-300 bg-steel-100 inline-block" aria-hidden="true" />
        ช่องที่ขีดฆ่า = จองเต็ม / ปิด
      </p>
    </div>
  );
}
