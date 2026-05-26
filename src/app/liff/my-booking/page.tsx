"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import { toZonedTime } from "date-fns-tz";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";

const TZ = "Asia/Bangkok";

interface BookingSlot {
  start_at: string;
  end_at: string;
  location_name: string;
}

interface BookingDetail {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  status: string;
  slot: BookingSlot;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start px-4 py-3 gap-3">
      <span className="text-xs text-steel-400 w-28 flex-shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-steel-900 font-medium">{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cancel confirm dialog
// ---------------------------------------------------------------------------

function CancelDialog({
  booking,
  onConfirm,
  onClose,
  cancelling,
}: {
  booking: BookingDetail;
  onConfirm: () => void;
  onClose: () => void;
  cancelling: boolean;
}) {
  const startBkk = toZonedTime(parseISO(booking.slot.start_at), TZ);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="ยืนยันการยกเลิก"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-2 text-red-600">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <span className="font-semibold text-sm">ยืนยันการยกเลิก?</span>
        </div>
        <p className="text-sm text-steel-600">
          คิว{" "}
          <span className="font-medium">
            {format(startBkk, "d LLLL yyyy HH:mm", { locale: th })}
          </span>{" "}
          ที่ {booking.slot.location_name} จะถูกยกเลิก
        </p>
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={cancelling}>
            ยกเลิก
          </Button>
          <Button variant="danger" className="flex-1" onClick={onConfirm} loading={cancelling}>
            ยืนยัน
          </Button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

type PageState = "lookup" | "found" | "not_found" | "cancelled";

export default function MyBookingPage() {
  const router = useRouter();
  const [empId, setEmpId] = useState("");
  const [empIdError, setEmpIdError] = useState<string | undefined>(undefined);
  const [looking, setLooking] = useState(false);
  const [pageState, setPageState] = useState<PageState>("lookup");
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = empId.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setEmpIdError("รหัสพนักงานต้องเป็นตัวเลข 6 หลัก");
      return;
    }
    setEmpIdError(undefined);
    setLooking(true);
    try {
      const res = await fetch(`/api/bookings/lookup?employee_id=${trimmed}`);
      if (res.status === 404) {
        setPageState("not_found");
        setBooking(null);
        return;
      }
      if (!res.ok) throw new Error("โหลดข้อมูลไม่สำเร็จ");
      const data = (await res.json()) as {
        booking: Omit<BookingDetail, "slot"> & {
          slot: {
            start_at: string;
            end_at: string;
            location?: { name: string } | null;
            location_name?: string;
          } | null;
        };
      };
      const b = data.booking;
      if (!b.slot) {
        throw new Error("ข้อมูลคิวไม่สมบูรณ์");
      }
      setBooking({
        ...b,
        slot: {
          start_at: b.slot.start_at,
          end_at: b.slot.end_at,
          location_name:
            b.slot.location_name ?? b.slot.location?.name ?? "—",
        },
      });
      setPageState("found");
    } catch {
      setEmpIdError("เกิดข้อผิดพลาด กรุณาลองใหม่");
    } finally {
      setLooking(false);
    }
  };

  const handleCancel = async () => {
    if (!booking) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await fetch(`/api/bookings/${booking.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: booking.employee_id }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "ยกเลิกไม่สำเร็จ");
      }
      setShowCancelDialog(false);
      setPageState("cancelled");
    } catch (err: unknown) {
      setCancelError(err instanceof Error ? err.message : "ยกเลิกไม่สำเร็จ");
      setShowCancelDialog(false);
    } finally {
      setCancelling(false);
    }
  };

  // Lookup form
  if (pageState === "lookup" || pageState === "not_found") {
    return (
      <div className="space-y-6 animate-fade-up">
        <div>
          <h1 className="text-base font-bold text-steel-900">ดูคิวของฉัน</h1>
          <p className="text-xs text-steel-500 mt-0.5">กรอกรหัสพนักงานเพื่อค้นหาการจอง</p>
        </div>

        <form onSubmit={(e) => { void handleLookup(e); }} className="space-y-4" noValidate>
          <Input
            label="รหัสพนักงาน"
            id="lookup-emp-id"
            inputMode="numeric"
            maxLength={6}
            placeholder="xxxxxx"
            autoComplete="off"
            value={empId}
            onChange={(e) => setEmpId(e.target.value.replace(/[^\d]/g, ""))}
            error={empIdError}
            hint="ตัวเลข 6 หลัก"
          />
          <Button type="submit" className="w-full" loading={looking} size="lg">
            ค้นหา
          </Button>
        </form>

        {pageState === "not_found" && (
          <div className="rounded-lg bg-steel-50 border border-steel-200 p-4 text-sm text-steel-600 text-center">
            ไม่พบการจองสำหรับรหัสพนักงาน <span className="font-mono font-semibold">{empId}</span>
          </div>
        )}

        <Button variant="ghost" size="sm" onClick={() => router.push("/liff")} className="text-steel-400 w-full">
          กลับหน้าหลัก
        </Button>
      </div>
    );
  }

  // Cancelled confirmation
  if (pageState === "cancelled") {
    return (
      <div className="space-y-6 animate-fade-up text-center">
        <div className="rounded-2xl bg-steel-100 p-8 space-y-2">
          <div className="text-4xl" aria-hidden="true">🗑️</div>
          <p className="font-bold text-steel-900">ยกเลิกการจองแล้ว</p>
          <p className="text-sm text-steel-500">คุณสามารถจองคิวใหม่ได้ทุกเมื่อ</p>
        </div>
        <Button onClick={() => router.push("/liff/book")} className="w-full">
          จองคิวใหม่
        </Button>
        <Button variant="ghost" onClick={() => router.push("/liff")} className="w-full text-steel-500">
          กลับหน้าหลัก
        </Button>
      </div>
    );
  }

  // Booking detail
  if (pageState === "found" && booking) {
    const startBkk = toZonedTime(parseISO(booking.slot.start_at), TZ);
    const endBkk = toZonedTime(parseISO(booking.slot.end_at), TZ);
    const dateLabel = format(startBkk, "EEEE d LLLL yyyy", { locale: th });
    const timeLabel = `${format(startBkk, "HH:mm")} – ${format(endBkk, "HH:mm")}`;

    const statusLabel: Record<string, string> = {
      booked: "รอฝึกอบรม",
      checked_in: "เช็คอินแล้ว",
      completed: "เสร็จสิ้น",
      no_show: "ไม่มาตามนัด",
      cancelled: "ยกเลิกแล้ว",
    };

    return (
      <div className="space-y-6 animate-fade-up">
        <div>
          <h1 className="text-base font-bold text-steel-900">คิวของฉัน</h1>
          <p className="text-xs text-steel-500 mt-0.5">รหัสพนักงาน {booking.employee_id}</p>
        </div>

        <div className="rounded-xl border border-steel-200 bg-white overflow-hidden">
          <div className="bg-safety-500 px-4 py-3">
            <p className="text-white font-semibold text-sm">{booking.slot.location_name}</p>
            <p className="text-white/80 text-xs mt-0.5">{dateLabel}</p>
          </div>
          <div className="divide-y divide-steel-100">
            <DetailRow label="เวลา" value={timeLabel} />
            <DetailRow label="ชื่อ-สกุล" value={`${booking.first_name} ${booking.last_name}`} />
            <DetailRow label="เบอร์โทร" value={booking.phone} />
            <DetailRow label="สถานะ" value={statusLabel[booking.status] ?? booking.status} />
          </div>
        </div>

        {cancelError && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
            {cancelError}
          </div>
        )}

        {booking.status === "booked" && (
          <Button
            variant="danger"
            className="w-full"
            onClick={() => setShowCancelDialog(true)}
          >
            ยกเลิกการจอง
          </Button>
        )}

        <Button variant="ghost" size="sm" onClick={() => { setPageState("lookup"); setBooking(null); }} className="text-steel-400 w-full">
          ค้นหาอีกครั้ง
        </Button>

        {showCancelDialog && (
          <CancelDialog
            booking={booking}
            onConfirm={() => { void handleCancel(); }}
            onClose={() => setShowCancelDialog(false)}
            cancelling={cancelling}
          />
        )}
      </div>
    );
  }

  return null;
}
