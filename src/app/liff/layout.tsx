import { ReactNode } from "react";
import LiffShell from "./LiffShell";

export const metadata = {
  title: "VR Safety Training",
};

export default function LiffLayout({ children }: { children: ReactNode }) {
  return (
    <LiffShell>
      <div className="min-h-screen bg-steel-50">
        {/* Safety accent bar */}
        <div className="h-1 bg-safety-500" aria-hidden="true" />
        {/* Header */}
        <header className="bg-white border-b border-steel-200 shadow-soft">
          <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg bg-safety-500 flex items-center justify-center flex-shrink-0"
              aria-hidden="true"
            >
              {/* Hard-hat icon inline SVG */}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
                aria-hidden="true"
              >
                <path d="M2 17h20v2H2z" />
                <path d="M12 3C8 3 5 6 5 10v7h14v-7c0-4-3-7-7-7z" />
                <path d="M12 3v4" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-steel-900 leading-none">
                VR Safety Training
              </p>
              <p className="text-xs text-steel-400 leading-none mt-0.5">
                จองคิวฝึกอบรม
              </p>
            </div>
          </div>
        </header>
        {/* Page content */}
        <main className="max-w-lg mx-auto px-4 py-6 pb-20">{children}</main>
      </div>
    </LiffShell>
  );
}
