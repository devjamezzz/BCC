"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";

// ---------------------------------------------------------------------------
// LocationContext — tracks the currently-selected location id.
// Persists to localStorage and reflects in URL search param ?location_id=
// ---------------------------------------------------------------------------

const LS_KEY = "admin_selected_location";

interface LocationContextValue {
  locationId: number | null;
  setLocationId: (id: number) => void;
}

export const LocationContext = createContext<LocationContextValue>({
  locationId: null,
  setLocationId: () => undefined,
});

export function useSelectedLocation(): LocationContextValue {
  return useContext(LocationContext);
}

// Helper to read locationId from the URL param (client-only).
function readFromUrl(): number | null {
  if (typeof window === "undefined") return null;
  const p = new URLSearchParams(window.location.search).get("location_id");
  const n = p ? parseInt(p, 10) : NaN;
  return isNaN(n) ? null : n;
}

// Helper to read from localStorage.
function readFromStorage(): number | null {
  if (typeof window === "undefined") return null;
  const v = localStorage.getItem(LS_KEY);
  const n = v ? parseInt(v, 10) : NaN;
  return isNaN(n) ? null : n;
}

export function useLocationState(): LocationContextValue {
  const [locationId, _setLocationId] = useState<number | null>(null);

  // Initialise from URL → localStorage on mount.
  useEffect(() => {
    const fromUrl = readFromUrl();
    const fromLs = readFromStorage();
    _setLocationId(fromUrl ?? fromLs);
  }, []);

  const setLocationId = useCallback((id: number) => {
    _setLocationId(id);
    if (typeof window !== "undefined") {
      localStorage.setItem(LS_KEY, String(id));
      // Reflect in URL without navigation.
      const url = new URL(window.location.href);
      url.searchParams.set("location_id", String(id));
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  return { locationId, setLocationId };
}
