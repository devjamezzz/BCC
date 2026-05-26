"use client";
import { useEffect, useState } from "react";
import { useSelectedLocation } from "../_ctx";
import type { Location } from "@/lib/supabase";

interface LocationSelectorProps {
  /** Called after the selection changes so parent tabs can react. */
  onChange?: (id: number) => void;
}

export default function LocationSelector({ onChange }: LocationSelectorProps) {
  const { locationId, setLocationId } = useSelectedLocation();
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/locations", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { locations: [] }))
      .then((data: { locations?: Location[] } | Location[]) => {
        const list = Array.isArray(data) ? data : (data.locations ?? []);
        setLocations(list);
        if (!locationId && list.length > 0) {
          const first = list.find((l) => l.active) ?? list[0];
          setLocationId(first.id);
          onChange?.(first.id);
        }
      })
      .finally(() => setLoading(false));
    // Only run once on mount — locationId intentionally excluded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = parseInt(e.target.value, 10);
    setLocationId(id);
    onChange?.(id);
  }

  if (loading) {
    return (
      <div className="h-10 w-48 animate-pulse rounded-xl bg-steel-200" />
    );
  }

  return (
    <select
      value={locationId ?? ""}
      onChange={handleChange}
      className="px-3.5 py-2 rounded-xl border border-steel-200 bg-white text-steel-800 text-sm font-semibold outline-none focus:ring-2 focus:ring-safety-500 cursor-pointer"
      aria-label="เลือกสถานที่"
    >
      {locations.map((loc) => (
        <option key={loc.id} value={loc.id}>
          {loc.name}
          {!loc.active ? " (ปิด)" : ""}
        </option>
      ))}
    </select>
  );
}
