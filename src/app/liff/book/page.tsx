"use client";
import { useReducer, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import { toZonedTime } from "date-fns-tz";
import { StepIndicator } from "@/components/StepIndicator";
import { Button } from "@/components/Button";
import { LocationPicker } from "./_components/LocationPicker";
import { DatePicker } from "./_components/DatePicker";
import { SlotPicker } from "./_components/SlotPicker";
import { DetailsForm, type FormValues } from "./_components/DetailsForm";
import { useLiffContext } from "../LiffShell";
import type { Location } from "@/lib/supabase";

const TZ = "Asia/Bangkok";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ApiSlot {
  id: number;
  start_at: string;
  end_at: string;
  status: string;
  booked: boolean;
}

interface WizardState {
  step: 0 | 1 | 2 | 3;
  location: Location | null;
  date: Date | null;
  slot: ApiSlot | null;
}

type WizardAction =
  | { type: "SELECT_LOCATION"; location: Location }
  | { type: "SELECT_DATE"; date: Date }
  | { type: "SELECT_SLOT"; slot: ApiSlot }
  | { type: "BACK" };

function reducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case "SELECT_LOCATION":
      return { ...state, step: 1, location: action.location, date: null, slot: null };
    case "SELECT_DATE":
      return { ...state, step: 2, date: action.date, slot: null };
    case "SELECT_SLOT":
      return { ...state, step: 3, slot: action.slot };
    case "BACK":
      return { ...state, step: Math.max(0, state.step - 1) as WizardState["step"] };
    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Existing booking modal
// ---------------------------------------------------------------------------

interface ExistingBooking {
  date: string;
  time: string;
  location: string;
}

function ExistingBookingModal({
  existing,
  onClose,
}: {
  existing: ExistingBooking;
  onClose: () => void;
}) {
  const router = useRouter();
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="มีคิวอยู่แล้ว"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 space-y-4 shadow-xl">
        <div className="flex items-center gap-2 text-caution-600">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <span className="font-semibold text-sm">คุณมีคิวอยู่แล้ว</span>
        </div>
        <div className="rounded-lg bg-steel-50 p-3 space-y-1 text-sm text-steel-700">
          <p><span className="font-medium">วันที่:</span> {existing.date}</p>
          <p><span className="font-medium">เวลา:</span> {existing.time}</p>
          <p><span className="font-medium">สถานที่:</span> {existing.location}</p>
        </div>
        <p className="text-xs text-steel-500">
          หากต้องการเปลี่ยนเวลา กรุณายกเลิกคิวเดิมก่อน
        </p>
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            ปิด
          </Button>
          <Button className="flex-1" onClick={() => router.push("/liff/my-booking")}>
            ดูคิวของฉัน
          </Button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------

function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div
      role="alert"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-xs w-full"
    >
      <div className="flex items-center gap-3 rounded-xl bg-red-600 text-white px-4 py-3 shadow-lift text-sm">
        <span className="flex-1">{message}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิด"
          className="text-white/70 hover:text-white"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

const STEP_LABELS = ["สถานที่", "วันที่", "เวลา", "ข้อมูล"];

export default function BookPage() {
  const [state, dispatch] = useReducer(reducer, {
    step: 0,
    location: null,
    date: null,
    slot: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [existingBooking, setExistingBooking] =
    useState<ExistingBooking | null>(null);
  const { userId } = useLiffContext();
  const router = useRouter();

  const formatSlotTime = (iso: string) =>
    format(toZonedTime(new Date(iso), TZ), "HH:mm", { locale: th });

  const handleSubmit = async (formValues: FormValues) => {
    if (!state.slot) return;
    setSubmitting(true);
    try {
      const body = {
        slot_id: state.slot.id,
        employee_id: formValues.employee_id.trim(),
        first_name: formValues.first_name.trim(),
        last_name: formValues.last_name.trim(),
        phone: formValues.phone.replace(/[^\d]/g, ""),
        ...(userId ? { line_user_id: userId } : {}),
      };
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.status === 201) {
        const data = (await res.json()) as {
          id: number;
          slot: { start_at: string; end_at: string; location_name: string };
        };
        // Stash full record so the confirmation page can render without
        // a second API round-trip (and without depending on the lookup
        // endpoint's different response shape).
        if (typeof window !== "undefined") {
          sessionStorage.setItem(
            "vr_last_booking",
            JSON.stringify({
              id: data.id,
              employee_id: body.employee_id,
              first_name: body.first_name,
              last_name: body.last_name,
              slot: data.slot,
            }),
          );
        }
        router.push(`/liff/book/confirmation?id=${data.id}`);
        return;
      }

      const data = (await res.json()) as {
        error: string;
        existing?: ExistingBooking;
      };

      if (res.status === 409 && data.error === "slot_taken") {
        setToast("คิวนี้ถูกจองไปแล้ว กรุณาเลือกเวลาใหม่");
        dispatch({ type: "BACK" }); // back to slot step
        return;
      }

      if (res.status === 409 && data.error === "employee_already_booked" && data.existing) {
        setExistingBooking(data.existing);
        return;
      }

      setToast("เกิดข้อผิดพลาด กรุณาลองใหม่");
    } catch {
      setToast("เกิดข้อผิดพลาด กรุณาลองใหม่");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Step indicator */}
      <StepIndicator steps={STEP_LABELS} currentStep={state.step} />

      {/* Step heading */}
      <div>
        {state.step === 0 && (
          <>
            <h1 className="text-base font-bold text-steel-900">เลือกสถานที่</h1>
            <p className="text-xs text-steel-500 mt-0.5">เลือกสถานที่ฝึกอบรม</p>
          </>
        )}
        {state.step === 1 && (
          <>
            <h1 className="text-base font-bold text-steel-900">เลือกวันที่</h1>
            <p className="text-xs text-steel-500 mt-0.5">{state.location?.name}</p>
          </>
        )}
        {state.step === 2 && (
          <>
            <h1 className="text-base font-bold text-steel-900">เลือกเวลา</h1>
            <p className="text-xs text-steel-500 mt-0.5">
              {state.date
                ? format(state.date, "EEEE d LLLL yyyy", { locale: th })
                : ""}
            </p>
          </>
        )}
        {state.step === 3 && (
          <>
            <h1 className="text-base font-bold text-steel-900">กรอกข้อมูล</h1>
            {state.slot && (
              <p className="text-xs text-steel-500 mt-0.5">
                {state.location?.name} ·{" "}
                {state.date
                  ? format(state.date, "d MMM", { locale: th })
                  : ""}{" "}
                · {formatSlotTime(state.slot.start_at)}–{formatSlotTime(state.slot.end_at)}
              </p>
            )}
          </>
        )}
      </div>

      {/* Step content */}
      {state.step === 0 && (
        <LocationPicker onSelect={(loc) => dispatch({ type: "SELECT_LOCATION", location: loc })} />
      )}
      {state.step === 1 && state.location && (
        <DatePicker
          locationId={state.location.id}
          onSelect={(date) => dispatch({ type: "SELECT_DATE", date })}
        />
      )}
      {state.step === 2 && state.location && state.date && (
        <SlotPicker
          locationId={state.location.id}
          date={state.date}
          onSelect={(slot) => dispatch({ type: "SELECT_SLOT", slot })}
        />
      )}
      {state.step === 3 && (
        <DetailsForm
          onSubmit={handleSubmit}
          submitting={submitting}
        />
      )}

      {/* Back button */}
      {state.step > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => dispatch({ type: "BACK" })}
          className="text-steel-500"
        >
          ← ย้อนกลับ
        </Button>
      )}

      {/* Toast */}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}

      {/* Existing booking modal */}
      {existingBooking && (
        <ExistingBookingModal
          existing={existingBooking}
          onClose={() => setExistingBooking(null)}
        />
      )}
    </div>
  );
}
