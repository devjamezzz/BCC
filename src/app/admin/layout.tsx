"use client";
import { useRouter } from "next/navigation";
import { ShieldCheck, LogOut } from "lucide-react";
import { LocationContext, useLocationState } from "./_ctx";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const locationState = useLocationState();

  async function handleLogout() {
    await fetch("/api/admin/logout", {
      method: "POST",
      credentials: "include",
    });
    router.push("/admin/login");
  }

  return (
    <LocationContext.Provider value={locationState}>
      <div className="min-h-screen bg-steel-50 text-steel-900">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-steel-900 text-white shadow-soft">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-3">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-safety-500 text-white flex items-center justify-center shrink-0">
                <ShieldCheck size={16} />
              </div>
              <span className="font-bold text-sm sm:text-base truncate">
                VR Safety Training Admin
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="shrink-0 flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">ออกจากระบบ</span>
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          {children}
        </main>
      </div>
    </LocationContext.Provider>
  );
}
