"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSelectedLocation } from "./_ctx";
import LocationSelector from "./_components/LocationSelector";
import TodayTab from "./_components/TodayTab";
import SlotsTab from "./_components/SlotsTab";
import GenerateTab from "./_components/GenerateTab";
import ExportTab from "./_components/ExportTab";
import EmployeesTab from "./_components/EmployeesTab";
import { ToastContainer } from "./_components/Toast";

type TabKey = "today" | "slots" | "employees" | "generate" | "export";

const TABS: { key: TabKey; label: string }[] = [
  { key: "today", label: "วันนี้" },
  { key: "slots", label: "ตารางสล็อต" },
  { key: "employees", label: "พนักงาน" },
  { key: "generate", label: "สร้างตาราง" },
  { key: "export", label: "Export" },
];

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="text-steel-400">โหลด…</div>}>
      <AdminPageInner />
    </Suspense>
  );
}

function AdminPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locationId } = useSelectedLocation();

  const rawTab = searchParams.get("tab") as TabKey | null;
  const activeTab: TabKey =
    rawTab && TABS.some((t) => t.key === rawTab) ? rawTab : "today";

  const [locationKey, setLocationKey] = useState(0);

  const handleLocationChange = useCallback(() => {
    setLocationKey((k) => k + 1);
  }, []);

  function setTab(key: TabKey) {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", key);
    router.push(url.toString(), { scroll: false });
  }

  useEffect(() => {
    fetch("/api/admin/locations", { credentials: "include" }).then((res) => {
      if (res.status === 401) {
        const loginUrl = `/admin/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
        router.replace(loginUrl);
      }
    });
  }, [router]);

  return (
    <>
      <ToastContainer />
      <div className="space-y-5">
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-steel-400">
              Admin
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-steel-900">
              VR Safety Training
            </h1>
          </div>
          <LocationSelector onChange={handleLocationChange} />
        </div>

        {/* Tab list — overflow-x scroll on mobile so all 5 tabs fit */}
        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
          <div className="flex gap-1 bg-steel-100 rounded-xl p-1 w-max sm:w-fit">
            {TABS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition whitespace-nowrap ${
                  activeTab === key
                    ? "bg-white text-steel-900 shadow-soft"
                    : "text-steel-500 hover:text-steel-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab panels */}
        <div key={`${locationKey}-${activeTab}`}>
          {activeTab === "today" && <TodayTab locationId={locationId} />}
          {activeTab === "slots" && <SlotsTab locationId={locationId} />}
          {activeTab === "employees" && <EmployeesTab locationId={locationId} />}
          {activeTab === "generate" && <GenerateTab locationId={locationId} />}
          {activeTab === "export" && <ExportTab locationId={locationId} />}
        </div>
      </div>
    </>
  );
}
