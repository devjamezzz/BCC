"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { Loader2, AlertTriangle } from "lucide-react";

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

interface LiffContextValue {
  liffReady: boolean;
  userId: string | null;
  displayName: string | null;
}

const LiffContext = createContext<LiffContextValue>({
  liffReady: false,
  userId: null,
  displayName: null,
});

export function useLiffContext(): LiffContextValue {
  return useContext(LiffContext);
}

// ---------------------------------------------------------------------------
// LiffShell
// ---------------------------------------------------------------------------

export default function LiffShell({ children }: { children: ReactNode }) {
  const [liffReady, setLiffReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const liffId = process.env.NEXT_PUBLIC_LIFF_ID;
      if (!liffId) {
        // Allow testing outside LINE without crashing
        if (mounted) setLiffReady(true);
        return;
      }

      try {
        const mod = await import("@line/liff");
        const liff = mod.default;
        await liff.init({ liffId });
        if (!mounted) return;

        if (liff.isLoggedIn()) {
          try {
            const profile = await liff.getProfile();
            if (mounted) {
              setUserId(profile.userId);
              setDisplayName(profile.displayName);
            }
          } catch {
            // Profile fetch failed — continue without profile
          }
        } else {
          // Not in LINE browser: still allow the app to work for testing
        }
        if (mounted) setLiffReady(true);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "LIFF init failed";
        if (mounted) {
          setInitError(msg);
          setLiffReady(true); // unblock UI
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  if (!liffReady) {
    return (
      <div className="min-h-screen bg-steel-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-steel-500">
          <Loader2 className="animate-spin" size={24} aria-hidden="true" />
          <p className="text-sm">กำลังโหลด...</p>
        </div>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="min-h-screen bg-steel-50 flex items-center justify-center p-6">
        <div className="rounded-xl border border-red-200 bg-white p-6 max-w-sm w-full space-y-3">
          <div className="flex items-center gap-2 text-red-600">
            <AlertTriangle size={18} aria-hidden="true" />
            <span className="font-semibold text-sm">ไม่สามารถเริ่ม LIFF ได้</span>
          </div>
          <p className="text-sm text-steel-600">{initError}</p>
          <p className="text-xs text-steel-400">
            กรุณาเปิดผ่าน LINE หรือติดต่อผู้ดูแลระบบ
          </p>
        </div>
      </div>
    );
  }

  return (
    <LiffContext.Provider value={{ liffReady, userId, displayName }}>
      {children}
    </LiffContext.Provider>
  );
}
