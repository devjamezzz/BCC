"use client";
import { useState, FormEvent } from "react";
import { Download } from "lucide-react";

interface ExportTabProps {
  locationId: number | null;
}

export default function ExportTab({ locationId }: ExportTabProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState(today);
  const [error, setError] = useState<string | null>(null);

  function handleDownload(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!dateFrom || !dateTo) {
      setError("กรุณาเลือกช่วงวันที่");
      return;
    }
    if (dateTo < dateFrom) {
      setError("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มต้น");
      return;
    }

    const params = new URLSearchParams({ date_from: dateFrom, date_to: dateTo });
    if (locationId) params.set("location_id", String(locationId));

    // Trigger browser download — server responds with xlsx blob.
    window.location.assign(`/api/admin/export?${params.toString()}`);
  }

  return (
    <form onSubmit={handleDownload} className="space-y-6 max-w-sm">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-steel-700">
            วันที่เริ่มต้น
          </label>
          <input
            type="date"
            required
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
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
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-steel-200 bg-white text-sm text-steel-800 outline-none focus:ring-2 focus:ring-safety-500"
          />
        </div>
      </div>

      {locationId && (
        <p className="text-xs text-steel-500">
          กรองตามสถานที่ที่เลือก (id: {locationId})
        </p>
      )}

      {!locationId && (
        <p className="text-xs text-steel-500">
          ไม่ได้เลือกสถานที่ — ดึงข้อมูลทุกสถานที่
        </p>
      )}

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-safety-600 hover:bg-safety-700 text-white text-sm font-semibold transition active:scale-95"
      >
        <Download size={16} />
        Download .xlsx
      </button>
    </form>
  );
}
