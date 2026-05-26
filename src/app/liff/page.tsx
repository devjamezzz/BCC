"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import { toZonedTime } from "date-fns-tz";
import { CalendarPlus, ClipboardList } from "lucide-react";
import { useLiffContext } from "./LiffShell";

const TZ = "Asia/Bangkok";

interface ExistingBooking {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  slot: {
    start_at: string;
    end_at: string;
    location: { name: string } | null;
  } | null;
}

export default function LiffHome() {
  const { displayName, userId, liffReady } = useLiffContext();
  const [checking, setChecking] = useState(true);
  const [existing, setExisting] = useState<ExistingBooking | null>(null);

  // Auto-detect: if this LINE user already has an active booking, show it.
  useEffect(() => {
    if (!liffReady) return;
    if (!userId) {
      setChecking(false);
      return;
    }
    fetch(`/api/bookings/lookup?line_user_id=${encodeURIComponent(userId)}`)
      .then(async (res) => {
        if (res.status === 404) return null;
        if (!res.ok) return null;
        const data = (await res.json()) as { booking: ExistingBooking };
        return data.booking;
      })
      .then((b) => setExisting(b))
      .finally(() => setChecking(false));
  }, [liffReady, userId]);

  if (checking) {
    return (
      <div className="space-y-4 animate-fade-up">
        <div className="h-24 rounded-xl bg-steel-100 animate-pulse" />
        <div className="h-20 rounded-xl bg-steel-100 animate-pulse" />
      </div>
    );
  }

  // ── User has active booking → show it inline + cancel link ──
  if (existing && existing.slot) {
    const startBkk = toZonedTime(parseISO(existing.slot.start_at), TZ);
    const endBkk = toZonedTime(parseISO(existing.slot.end_at), TZ);
    const dateLabel = format(startBkk, "EEEE d LLLL yyyy", { locale: th });
    const timeLabel = `${format(startBkk, "HH:mm")} – ${format(endBkk, "HH:mm")}`;
    const locName = existing.slot.location?.name ?? "—";

    return (
      <div className="animate-fade-up space-y-5">
        <div className="rounded-xl bg-safety-500 p-5 text-white">
          <p className="text-xs font-medium opacity-80">
            {displayName ? `สวัสดี, ${displayName}` : "คิวของคุณ"}
          </p>
          <p className="mt-1 text-lg font-bold">คุณมีคิวฝึกอบรม VR</p>
        </div>

        <div className="rounded-xl border border-steel-200 bg-white overflow-hidden">
          <div className="bg-steel-900 px-4 py-3">
            <p className="text-white font-semibold text-sm">{locName}</p>
            <p className="text-white/70 text-xs mt-0.5">{dateLabel}</p>
          </div>
          <div className="divide-y divide-steel-100">
            <Row label="เวลา" value={timeLabel} />
            <Row
              label="ชื่อ"
              value={`${existing.first_name} ${existing.last_name}`}
            />
            <Row label="รหัสพนักงาน" value={existing.employee_id} />
          </div>
        </div>

        <Link
          href="/liff/my-booking"
          className="flex items-center justify-center w-full rounded-xl border border-steel-300 bg-white text-steel-700 text-sm font-medium py-2.5 hover:bg-steel-50 transition-colors"
        >
          ดูรายละเอียด / ยกเลิก
        </Link>

        <p className="text-xs text-steel-400 text-center">
          พนักงาน 1 คนจองได้คิวเดียว — ต้องยกเลิกก่อนจึงจะจองใหม่ได้
        </p>
      </div>
    );
  }

  // ── No booking → show book + lookup ──
  return (
    <div className="animate-fade-up space-y-6">
      <div className="rounded-xl bg-safety-500 p-5 text-white">
        <p className="text-sm font-medium opacity-80">
          {displayName ? `สวัสดี, ${displayName}` : "สวัสดี"}
        </p>
        <p className="mt-1 text-xl font-bold">VR Safety Training</p>
        <p className="mt-1 text-sm opacity-75">
          เลือกจองคิวฝึกอบรมความปลอดภัยด้วย VR
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <Link
          href="/liff/book"
          className="flex items-center gap-4 rounded-xl border-2 border-safety-500 bg-white p-5 hover:bg-safety-50 active:bg-safety-100 transition-colors group"
        >
          <div className="w-12 h-12 rounded-xl bg-safety-500 flex items-center justify-center flex-shrink-0 group-hover:bg-safety-600 transition-colors">
            <CalendarPlus className="text-white" size={24} aria-hidden="true" />
          </div>
          <div>
            <p className="font-bold text-steel-900 text-lg">จองคิว</p>
            <p className="text-sm text-steel-500">เลือกสถานที่ วัน และเวลา</p>
          </div>
        </Link>

        <Link
          href="/liff/my-booking"
          className="flex items-center gap-4 rounded-xl border border-steel-200 bg-white p-5 hover:bg-steel-50 active:bg-steel-100 transition-colors group"
        >
          <div className="w-12 h-12 rounded-xl bg-steel-100 flex items-center justify-center flex-shrink-0 group-hover:bg-steel-200 transition-colors">
            <ClipboardList className="text-steel-600" size={24} aria-hidden="true" />
          </div>
          <div>
            <p className="font-bold text-steel-900 text-lg">ค้นหาด้วยรหัสพนักงาน</p>
            <p className="text-sm text-steel-500">เผื่อเปิดจากเครื่องอื่น</p>
          </div>
        </Link>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start px-4 py-3 gap-3">
      <span className="text-xs text-steel-400 w-24 flex-shrink-0 pt-0.5">
        {label}
      </span>
      <span className="text-sm text-steel-900 font-medium">{value}</span>
    </div>
  );
}
