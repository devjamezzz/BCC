"use client";
import { useState, FormEvent } from "react";
import { eachDayOfInterval, parseISO, getDay } from "date-fns";

const WEEKDAYS = [
  { label: "อา", value: 0 },
  { label: "จ", value: 1 },
  { label: "อ", value: 2 },
  { label: "พ", value: 3 },
  { label: "พฤ", value: 4 },
  { label: "ศ", value: 5 },
  { label: "ส", value: 6 },
];

interface GenerateTabProps {
  locationId: number | null;
}

interface GenerateResult {
  created: number;
  skipped_existing: number;
}

export default function GenerateTab({ locationId }: GenerateTabProps) {
  const today = new Date().toISOString().slice(0, 10);

  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(today);
  const [weekdays, setWeekdays] = useState<number[]>([3, 5]); // Wed + Fri
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("14:00");
  const [slotMinutes, setSlotMinutes] = useState(15);
  const [preview, setPreview] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function toggleWeekday(day: number) {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
    setPreview(null);
  }

  function calcPreview() {
    if (!dateFrom || !dateTo || weekdays.length === 0 || !startTime || !endTime) {
      setPreview("กรุณากรอกข้อมูลให้ครบ");
      return;
    }
    const start = parseISO(dateFrom);
    const end = parseISO(dateTo);
    if (end < start) {
      setPreview("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มต้น");
      return;
    }

    const days = eachDayOfInterval({ start, end }).filter((d) =>
      weekdays.includes(getDay(d)),
    );

    const [sh, sm] = startTime.split(":").map(Number);
    const [eh, em] = endTime.split(":").map(Number);
    const startMins = sh * 60 + sm;
    const endMins = eh * 60 + em;
    const slotsPerDay =
      slotMinutes > 0 ? Math.floor((endMins - startMins) / slotMinutes) : 0;

    if (slotsPerDay <= 0) {
      setPreview("เวลาสิ้นสุดต้องหลังเวลาเริ่มต้น และ slot_minutes > 0");
      return;
    }

    const totalSlots = days.length * slotsPerDay;
    setPreview(
      `จะสร้าง ${days.length} วัน × ${slotsPerDay} slot = ${totalSlots} slot`,
    );
  }

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    if (!locationId) {
      setToast("กรุณาเลือกสถานที่ก่อน");
      return;
    }

    setLoading(true);
    setToast(null);

    try {
      const res = await fetch("/api/admin/slots", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location_id: locationId,
          date_from: dateFrom,
          date_to: dateTo,
          weekdays,
          start_time: startTime,
          end_time: endTime,
          slot_minutes: slotMinutes,
        }),
      });

      if (res.ok) {
        const data: GenerateResult = await res.json();
        setToast(
          `สร้างสำเร็จ ${data.created} slot (ข้าม ${data.skipped_existing} ที่มีอยู่แล้ว)`,
        );
        setPreview(null);
      } else {
        const err: unknown = await res.json().catch(() => ({}));
        const msg =
          err && typeof err === "object" && "error" in err
            ? String((err as Record<string, unknown>).error)
            : "เกิดข้อผิดพลาด";
        setToast(`ผิดพลาด: ${msg}`);
      }
    } catch {
      setToast("ไม่สามารถเชื่อมต่อได้");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleGenerate} className="space-y-6 max-w-lg">
      {/* Date range */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-steel-700">
            วันที่เริ่มต้น
          </label>
          <input
            type="date"
            required
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPreview(null);
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-steel-700">
            วันที่สิ้นสุด
          </label>
          <input
            type="date"
            required
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPreview(null);
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
          />
        </div>
      </div>

      {/* Weekday checkboxes */}
      <div className="space-y-2">
        <p className="text-sm font-semibold text-steel-700">วันในสัปดาห์</p>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map(({ label, value }) => {
            const checked = weekdays.includes(value);
            return (
              <label
                key={value}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-semibold cursor-pointer select-none transition ${
                  checked
                    ? "bg-safety-500 border-safety-500 text-white"
                    : "bg-white border-steel-200 text-steel-700 hover:border-steel-300"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => toggleWeekday(value)}
                />
                {label}
              </label>
            );
          })}
        </div>
      </div>

      {/* Time range */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-steel-700">
            เวลาเริ่มต้น
          </label>
          <input
            type="time"
            required
            value={startTime}
            onChange={(e) => {
              setStartTime(e.target.value);
              setPreview(null);
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-steel-700">
            เวลาสิ้นสุด
          </label>
          <input
            type="time"
            required
            value={endTime}
            onChange={(e) => {
              setEndTime(e.target.value);
              setPreview(null);
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
          />
        </div>
      </div>

      {/* Slot minutes */}
      <div className="space-y-1.5">
        <label className="block text-sm font-semibold text-steel-700">
          ระยะเวลาต่อ slot (นาที)
        </label>
        <input
          type="number"
          required
          min={5}
          max={120}
          value={slotMinutes}
          onChange={(e) => {
            setSlotMinutes(parseInt(e.target.value, 10) || 15);
            setPreview(null);
          }}
          className="w-full px-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
        />
      </div>

      {/* Preview result */}
      {preview && (
        <div className="px-4 py-3 rounded-xl bg-caution-50 border border-caution-200 text-sm text-caution-700 font-medium">
          {preview}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium border ${
            toast.startsWith("ผิดพลาด") || toast.startsWith("ไม่สามารถ") || toast.startsWith("กรุณา")
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-green-50 border-green-200 text-green-700"
          }`}
        >
          {toast}
        </div>
      )}

      {/* Buttons */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={calcPreview}
          className="flex-1 py-2.5 px-4 rounded-xl border border-steel-300 bg-white text-sm font-semibold text-steel-700 hover:bg-steel-50 transition"
        >
          Preview
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 py-2.5 px-4 rounded-xl bg-safety-600 hover:bg-safety-700 disabled:opacity-60 text-white text-sm font-semibold transition active:scale-95"
        >
          {loading ? "กำลังสร้าง…" : "Generate"}
        </button>
      </div>
    </form>
  );
}
