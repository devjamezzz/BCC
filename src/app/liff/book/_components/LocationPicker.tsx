"use client";
import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { clsx } from "clsx";
import type { Location } from "@/lib/supabase";

interface LocationPickerProps {
  onSelect: (location: Location) => void;
}

export function LocationPicker({ onSelect }: LocationPickerProps) {
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/locations")
      .then(async (res) => {
        if (!res.ok) throw new Error("โหลดสถานที่ไม่สำเร็จ");
        const data = (await res.json()) as { locations: Location[] };
        setLocations(data.locations);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-steel-100 animate-pulse" />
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

  return (
    <div className="space-y-3">
      {locations.map((loc) => (
        <button
          key={loc.id}
          type="button"
          onClick={() => {
            setSelected(loc.id);
            onSelect(loc);
          }}
          className={clsx(
            "w-full text-left rounded-xl border-2 p-4 transition-colors",
            selected === loc.id
              ? "border-safety-500 bg-safety-50"
              : "border-steel-200 bg-white hover:border-steel-300 hover:bg-steel-50"
          )}
          aria-pressed={selected === loc.id}
        >
          <div className="flex items-start gap-3">
            <div
              className={clsx(
                "w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0",
                selected === loc.id
                  ? "bg-safety-500 text-white"
                  : "bg-steel-100 text-steel-500"
              )}
            >
              <MapPin size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-steel-900 text-sm">{loc.name}</p>
              {loc.address && (
                <p className="text-xs text-steel-500 mt-0.5 leading-relaxed">
                  {loc.address}
                </p>
              )}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
