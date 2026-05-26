"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { format, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import { toZonedTime } from "date-fns-tz";
import { Button } from "@/components/Button";

const TZ = "Asia/Bangkok";

interface BookingSlot {
  start_at: string;
  end_at: string;
  location_name: string;
}

interface ConfirmData {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  slot: BookingSlot;
}

// Build an .ics data URL for calendar export (no API call needed)
function buildIcsDataUrl(booking: ConfirmData): string {
  const start = toZonedTime(new Date(booking.slot.start_at), TZ);
  const end = toZonedTime(new Date(booking.slot.end_at), TZ);

  const pad = (n: number) => String(n).padStart(2, "0");
  const toIcsDate = (d: Date) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//VR Safety Training//TH",
    "BEGIN:VEVENT",
    `DTSTART;TZID=Asia/Bangkok:${toIcsDate(start)}`,
    `DTEND;TZID=Asia/Bangkok:${toIcsDate(end)}`,
    `SUMMARY:VR Safety Training — ${booking.slot.location_name}`,
    `DESCRIPTION:รหัสพนักงาน ${booking.employee_id}`,
    `LOCATION:${booking.slot.location_name}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

export default function ConfirmationPage() {
  const sp = useSearchParams();
  const router = useRouter();

  const id = sp.get("id");
  const [booking, setBooking] = useState<ConfirmData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Read the just-submitted booking from sessionStorage (set by the wizard).
    if (typeof window === "undefined") return;
    try {
      const raw = sessionStorage.getItem("vr_last_booking");
      if (!raw) {
        setError("ไม่พบข้อมูลการจอง กรุณาจองใหม่อีกครั้ง");
        setLoading(false);
        return;
      }
      const parsed = JSON.parse(raw) as ConfirmData;
      if (id && String(parsed.id) !== String(id)) {
        setError("ข้อมูลการจองไม่ตรงกัน กรุณาจองใหม่");
        setLoading(false);
        return;
      }
      setBooking(parsed);
    } catch {
      setError("ข้อมูลการจองเสียหาย กรุณาจองใหม่");
    } finally {
      setLoading(false);
    }
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col gap-4 animate-fade-up">
        <div className="h-40 rounded-2xl bg-steel-100 animate-pulse" />
        <div className="h-8 rounded-lg bg-steel-100 animate-pulse w-3/4" />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="space-y-4 animate-fade-up">
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {error ?? "ไม่พบข้อมูลการจอง"}
        </div>
        <Button variant="secondary" onClick={() => router.push("/liff")}>
          กลับหน้าหลัก
        </Button>
      </div>
    );
  }

  const startBkk = toZonedTime(parseISO(booking.slot.start_at), TZ);
  const endBkk = toZonedTime(parseISO(booking.slot.end_at), TZ);
  const dateLabel = format(startBkk, "EEEE d LLLL yyyy", { locale: th });
  const timeLabel = `${format(startBkk, "HH:mm")} – ${format(endBkk, "HH:mm")}`;
  const icsUrl = buildIcsDataUrl(booking);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Success card */}
      <div className="rounded-2xl bg-safety-500 text-white p-6 text-center space-y-2">
        <div className="text-5xl" aria-hidden="true">✅</div>
        <h1 className="text-xl font-bold mt-2">จองสำเร็จ!</h1>
        <p className="text-sm opacity-80">
          {booking.first_name} {booking.last_name} (#{booking.employee_id})
        </p>
      </div>

      {/* Details */}
      <div className="rounded-xl border border-steel-200 bg-white divide-y divide-steel-100">
        <DetailRow label="สถานที่" value={booking.slot.location_name} />
        <DetailRow label="วันที่" value={dateLabel} />
        <DetailRow label="เวลา" value={timeLabel} />
        <DetailRow label="รหัสพนักงาน" value={booking.employee_id} />
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-3">
        <a
          href={icsUrl}
          download="vr-training.ics"
          className="flex items-center justify-center gap-2 rounded-lg border-2 border-safety-500 text-safety-600 font-medium text-sm px-4 py-2.5 hover:bg-safety-50 transition-colors"
          aria-label="เพิ่มในปฏิทิน"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="w-4 h-4"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          เพิ่มในปฏิทิน
        </a>
        <Button variant="secondary" onClick={() => router.push("/liff")}>
          กลับหน้าหลัก
        </Button>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start px-4 py-3 gap-3">
      <span className="text-xs text-steel-400 w-24 flex-shrink-0 pt-0.5">
        {label}
      </span>
      <span className="text-sm text-steel-900 font-medium">{value}</span>
    </div>
  );
}
