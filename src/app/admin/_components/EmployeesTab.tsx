"use client";
import { useEffect, useState, useCallback, useMemo } from "react";
import { format, parseISO, startOfMonth, endOfMonth } from "date-fns";
import { th } from "date-fns/locale";
import { Search, Loader2, Send, XCircle, CheckCircle, MoreHorizontal } from "lucide-react";
import type { BookingStatus } from "@/lib/supabase";
import { showToast } from "./Toast";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface BookingRow {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  status: BookingStatus;
  line_user_id: string | null;
  checked_in_at: string | null;
  reminded_at: string | null;
  created_at: string;
  updated_at: string;
  slot: {
    id: number;
    start_at: string;
    end_at: string;
    location: { id: number; name: string } | null;
  } | null;
}

type StatusFilter = "all" | BookingStatus;

interface EmployeesTabProps {
  locationId: number | null;
}

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------
const STATUS_LABEL: Record<BookingStatus, string> = {
  booked: "รอเช็คอิน",
  checked_in: "เช็คอินแล้ว",
  completed: "เสร็จสิ้น",
  no_show: "No-show",
  cancelled: "ยกเลิก",
};

const STATUS_CLASS: Record<BookingStatus, string> = {
  booked: "bg-safety-100 text-safety-700",
  checked_in: "bg-green-100 text-green-700",
  completed: "bg-steel-100 text-steel-700",
  no_show: "bg-red-100 text-red-700",
  cancelled: "bg-steel-50 text-steel-400",
};

function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_CLASS[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Action button helpers
// ---------------------------------------------------------------------------
interface ActionBtnProps {
  label: string;
  onClick: () => void;
  busy: boolean;
  variant: "primary" | "danger" | "secondary";
}

function ActionBtn({ label, onClick, busy, variant }: ActionBtnProps) {
  const cls = {
    primary: "bg-safety-500 hover:bg-safety-600 text-white",
    danger: "bg-red-50 border border-red-200 hover:bg-red-100 text-red-700",
    secondary: "bg-steel-100 hover:bg-steel-200 text-steel-700",
  }[variant];

  return (
    <button
      onClick={onClick}
      disabled={busy}
      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition disabled:opacity-40 ${cls}`}
    >
      {busy && <Loader2 size={11} className="animate-spin" />}
      {label}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Reminder button (standalone — no booking state change)
// ---------------------------------------------------------------------------
function ReminderBtn({ bookingId, hasLine, onSent }: { bookingId: number; hasLine: boolean; onSent: () => void }) {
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
      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition bg-steel-100 hover:bg-steel-200 text-steel-700 disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {busy ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
      Reminder
    </button>
  );
}

// ---------------------------------------------------------------------------
// Mobile card row
// ---------------------------------------------------------------------------
interface MobileCardProps {
  booking: BookingRow;
  selected: boolean;
  onSelect: (id: number, val: boolean) => void;
  onAction: (id: number, action: "checkin" | "noshow") => Promise<void>;
  onRefresh: () => void;
  actionBusy: number | null;
}

function MobileCard({ booking: b, selected, onSelect, onAction, onRefresh, actionBusy }: MobileCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isActive = b.status === "booked" || b.status === "checked_in";

  return (
    <div className={`bg-white border rounded-xl p-3 shadow-soft relative ${selected ? "border-safety-400 ring-1 ring-safety-300" : "border-steel-200"}`}>
      <div className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onSelect(b.id, e.target.checked)}
          className="mt-0.5 accent-safety-500"
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-steel-900">{b.first_name} {b.last_name}</p>
          <p className="text-xs text-steel-500">รหัส {b.employee_id}</p>
          {b.slot && (
            <p className="text-xs text-steel-400 mt-0.5">
              {format(parseISO(b.slot.start_at), "d MMM", { locale: th })}{" "}
              {format(parseISO(b.slot.start_at), "HH:mm")}–{format(parseISO(b.slot.end_at), "HH:mm")}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <StatusBadge status={b.status} />
          <div className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-steel-100 text-steel-500 transition"
            >
              <MoreHorizontal size={15} />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-8 z-20 bg-white border border-steel-200 rounded-xl shadow-lift py-1 min-w-[140px]">
                {b.status === "booked" && (
                  <button
                    onClick={() => { void onAction(b.id, "checkin"); setMenuOpen(false); }}
                    disabled={actionBusy === b.id}
                    className="w-full text-left px-3 py-2 text-xs text-green-700 hover:bg-green-50 flex items-center gap-2"
                  >
                    <CheckCircle size={13} /> Check-in
                  </button>
                )}
                {isActive && (
                  <button
                    onClick={() => { void onAction(b.id, "noshow"); setMenuOpen(false); }}
                    disabled={actionBusy === b.id}
                    className="w-full text-left px-3 py-2 text-xs text-red-700 hover:bg-red-50 flex items-center gap-2"
                  >
                    <XCircle size={13} /> No-show
                  </button>
                )}
                {b.status === "booked" && (
                  <div className="px-3 py-2 border-t border-steel-100">
                    <ReminderBtn bookingId={b.id} hasLine={!!b.line_user_id} onSent={onRefresh} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// EmployeesTab
// ---------------------------------------------------------------------------
export default function EmployeesTab({ locationId }: EmployeesTabProps) {
  const now = new Date();
  const defaultFrom = format(startOfMonth(now), "yyyy-MM-dd");
  const defaultTo = format(endOfMonth(now), "yyyy-MM-dd");

  const [rows, setRows] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState(defaultFrom);
  const [dateTo, setDateTo] = useState(defaultTo);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [actionBusy, setActionBusy] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = useCallback(async () => {
    if (!locationId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        location_id: String(locationId),
        date_from: dateFrom,
        date_to: dateTo,
      });
      const res = await fetch(`/api/admin/bookings?${params.toString()}`, {
        credentials: "include",
      });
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
  }, [locationId, dateFrom, dateTo]);

  useEffect(() => {
    void load();
  }, [load]);

  // Reset selection when rows change.
  useEffect(() => {
    setSelected(new Set());
  }, [rows]);

  // Client-side filter by status + search.
  const filtered = useMemo(() => {
    return rows.filter((b) => {
      const matchStatus = statusFilter === "all" || b.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        b.employee_id.toLowerCase().includes(q) ||
        b.first_name.toLowerCase().includes(q) ||
        b.last_name.toLowerCase().includes(q) ||
        b.phone.includes(q);
      return matchStatus && matchSearch;
    });
  }, [rows, statusFilter, search]);

  function toggleSelect(id: number, val: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (val) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(val: boolean) {
    if (val) {
      setSelected(new Set(filtered.map((b) => b.id)));
    } else {
      setSelected(new Set());
    }
  }

  async function handleAction(id: number, action: "checkin" | "noshow") {
    setActionBusy(id);
    const endpoint =
      action === "checkin"
        ? `/api/admin/bookings/${id}/checkin`
        : `/api/admin/bookings/${id}/no-show`;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        showToast(
          action === "checkin" ? "Check-in สำเร็จ" : "บันทึก no-show สำเร็จ",
          "success",
        );
        await load();
      } else {
        showToast("ดำเนินการไม่สำเร็จ", "error");
      }
    } catch {
      showToast("ไม่สามารถเชื่อมต่อได้", "error");
    } finally {
      setActionBusy(null);
    }
  }

  async function bulkReminder() {
    setBulkBusy(true);
    const ids = filtered.filter((b) => selected.has(b.id) && b.status === "booked" && b.line_user_id);
    let ok = 0;
    let fail = 0;
    await Promise.all(
      ids.map(async (b) => {
        try {
          const res = await fetch(`/api/admin/bookings/${b.id}/send-reminder`, {
            method: "POST",
            credentials: "include",
          });
          if (res.ok) ok++;
          else fail++;
        } catch {
          fail++;
        }
      }),
    );
    showToast(
      fail === 0
        ? `ส่ง reminder ${ok} รายการสำเร็จ`
        : `ส่งสำเร็จ ${ok} / ผิดพลาด ${fail}`,
      fail > 0 ? "error" : "success",
    );
    await load();
    setBulkBusy(false);
  }

  async function bulkNoShow() {
    setBulkBusy(true);
    const ids = filtered.filter((b) => selected.has(b.id) && (b.status === "booked" || b.status === "checked_in"));
    let ok = 0;
    let fail = 0;
    await Promise.all(
      ids.map(async (b) => {
        try {
          const res = await fetch(`/api/admin/bookings/${b.id}/no-show`, {
            method: "POST",
            credentials: "include",
          });
          if (res.ok) ok++;
          else fail++;
        } catch {
          fail++;
        }
      }),
    );
    showToast(
      fail === 0
        ? `บันทึก no-show ${ok} รายการสำเร็จ`
        : `สำเร็จ ${ok} / ผิดพลาด ${fail}`,
      fail > 0 ? "error" : "success",
    );
    await load();
    setBulkBusy(false);
  }

  if (!locationId) {
    return (
      <p className="text-steel-400 text-sm py-8 text-center">
        กรุณาเลือกสถานที่ก่อน
      </p>
    );
  }

  const allSelected = filtered.length > 0 && filtered.every((b) => selected.has(b.id));
  const someSelected = selected.size > 0;

  const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
    { value: "all", label: "ทุกสถานะ" },
    { value: "booked", label: "รอเช็คอิน" },
    { value: "checked_in", label: "เช็คอินแล้ว" },
    { value: "completed", label: "เสร็จสิ้น" },
    { value: "no_show", label: "No-show" },
    { value: "cancelled", label: "ยกเลิก" },
  ];

  return (
    <div className="space-y-4 pb-20">
      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row gap-2 sm:items-end flex-wrap">
        {/* Search */}
        <div className="relative flex-1 min-w-[180px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-steel-400" />
          <input
            type="text"
            placeholder="รหัสพนักงาน / ชื่อ / เบอร์"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
          />
        </div>

        {/* Status filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="px-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        {/* Date range */}
        <div className="flex gap-2 items-center">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
          />
          <span className="text-steel-400 text-sm">–</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
          />
        </div>
      </div>

      {/* Count */}
      <p className="text-xs text-steel-500">
        พบ {filtered.length} รายการ {rows.length !== filtered.length && `(จากทั้งหมด ${rows.length})`}
      </p>

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 bg-steel-100 animate-pulse rounded-xl" />
          ))}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <p className="text-sm text-steel-400 py-8 text-center">ไม่มีรายการ</p>
      )}

      {/* Desktop table — hidden on mobile */}
      {!loading && filtered.length > 0 && (
        <>
          <div className="hidden sm:block overflow-x-auto rounded-2xl border border-steel-200 shadow-soft">
            <table className="min-w-full text-sm">
              <thead className="bg-steel-50 border-b border-steel-200">
                <tr>
                  <th className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={(e) => toggleAll(e.target.checked)}
                      className="accent-safety-500"
                    />
                  </th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-steel-600 uppercase tracking-wider">รหัส</th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-steel-600 uppercase tracking-wider">ชื่อ–สกุล</th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-steel-600 uppercase tracking-wider">เบอร์</th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-steel-600 uppercase tracking-wider">วัน</th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-steel-600 uppercase tracking-wider">เวลา</th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-steel-600 uppercase tracking-wider">สถานที่</th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-steel-600 uppercase tracking-wider">สถานะ</th>
                  <th className="px-3 py-3 text-left text-xs font-bold text-steel-600 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100 bg-white">
                {filtered.map((b) => {
                  const isActive = b.status === "booked" || b.status === "checked_in";
                  return (
                    <tr key={b.id} className={`hover:bg-steel-50 transition ${selected.has(b.id) ? "bg-safety-50" : ""}`}>
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={selected.has(b.id)}
                          onChange={(e) => toggleSelect(b.id, e.target.checked)}
                          className="accent-safety-500"
                        />
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-steel-700">{b.employee_id}</td>
                      <td className="px-3 py-2.5 font-semibold text-steel-900 whitespace-nowrap">{b.first_name} {b.last_name}</td>
                      <td className="px-3 py-2.5 text-steel-600 text-xs">{b.phone}</td>
                      <td className="px-3 py-2.5 text-steel-600 text-xs whitespace-nowrap">
                        {b.slot ? format(parseISO(b.slot.start_at), "d/MM", { locale: th }) : "–"}
                      </td>
                      <td className="px-3 py-2.5 text-steel-600 text-xs whitespace-nowrap">
                        {b.slot
                          ? `${format(parseISO(b.slot.start_at), "HH:mm")}–${format(parseISO(b.slot.end_at), "HH:mm")}`
                          : "–"}
                      </td>
                      <td className="px-3 py-2.5 text-steel-600 text-xs">{b.slot?.location?.name ?? "–"}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {b.status === "booked" && (
                            <ActionBtn
                              label="Check-in"
                              onClick={() => void handleAction(b.id, "checkin")}
                              busy={actionBusy === b.id}
                              variant="primary"
                            />
                          )}
                          {isActive && (
                            <ActionBtn
                              label="No-show"
                              onClick={() => void handleAction(b.id, "noshow")}
                              busy={actionBusy === b.id}
                              variant="danger"
                            />
                          )}
                          {b.status === "booked" && (
                            <ReminderBtn
                              bookingId={b.id}
                              hasLine={!!b.line_user_id}
                              onSent={load}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards — shown only on < sm */}
          <div className="sm:hidden space-y-2">
            <div className="flex items-center gap-2 mb-1">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => toggleAll(e.target.checked)}
                className="accent-safety-500"
              />
              <span className="text-xs text-steel-500">เลือกทั้งหมด</span>
            </div>
            {filtered.map((b) => (
              <MobileCard
                key={b.id}
                booking={b}
                selected={selected.has(b.id)}
                onSelect={toggleSelect}
                onAction={handleAction}
                onRefresh={load}
                actionBusy={actionBusy}
              />
            ))}
          </div>
        </>
      )}

      {/* Sticky bulk action footer */}
      {someSelected && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-steel-900 text-white px-4 py-3 flex items-center gap-3 shadow-lift">
          <span className="text-sm font-semibold">{selected.size} รายการ</span>
          <div className="flex gap-2 ml-auto">
            <button
              onClick={() => void bulkReminder()}
              disabled={bulkBusy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 transition disabled:opacity-50"
            >
              {bulkBusy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
              ส่ง reminder
            </button>
            <button
              onClick={() => void bulkNoShow()}
              disabled={bulkBusy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500 hover:bg-red-600 transition disabled:opacity-50"
            >
              {bulkBusy ? <Loader2 size={12} className="animate-spin" /> : <XCircle size={12} />}
              บันทึก no-show
            </button>
            <button
              onClick={() => setSelected(new Set())}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 transition"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
