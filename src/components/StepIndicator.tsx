import { clsx } from "clsx";

interface StepIndicatorProps {
  steps: string[];
  currentStep: number; // 0-indexed
}

export function StepIndicator({ steps, currentStep }: StepIndicatorProps) {
  return (
    <div className="flex items-center gap-0" role="list" aria-label="ขั้นตอน">
      {steps.map((label, i) => {
        const done = i < currentStep;
        const active = i === currentStep;
        return (
          <div key={i} className="flex items-center flex-1 last:flex-none" role="listitem">
            <div className="flex flex-col items-center gap-1 flex-shrink-0">
              <div
                className={clsx(
                  "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors",
                  done && "bg-safety-500 border-safety-500 text-white",
                  active && "bg-white border-safety-500 text-safety-600",
                  !done && !active && "bg-white border-steel-300 text-steel-400"
                )}
                aria-current={active ? "step" : undefined}
              >
                {done ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  i + 1
                )}
              </div>
              <span
                className={clsx(
                  "text-[10px] font-medium whitespace-nowrap",
                  active ? "text-safety-600" : done ? "text-steel-600" : "text-steel-400"
                )}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={clsx(
                  "h-0.5 flex-1 mx-1 mb-4 transition-colors",
                  done ? "bg-safety-500" : "bg-steel-200"
                )}
                aria-hidden="true"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
