"use client";
import { useEffect, useState } from "react";
import { CheckCircle, XCircle, X } from "lucide-react";

export type ToastVariant = "success" | "error";

export interface ToastMessage {
  id: number;
  text: string;
  variant: ToastVariant;
}

let _counter = 0;
type Listener = (msgs: ToastMessage[]) => void;
const listeners = new Set<Listener>();
let _msgs: ToastMessage[] = [];

function notify(msgs: ToastMessage[]) {
  _msgs = msgs;
  listeners.forEach((l) => l(msgs));
}

export function showToast(text: string, variant: ToastVariant = "success") {
  const id = ++_counter;
  const next = [..._msgs, { id, text, variant }];
  notify(next);
  setTimeout(() => {
    notify(_msgs.filter((m) => m.id !== id));
  }, 3000);
}

export function ToastContainer() {
  const [msgs, setMsgs] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const l: Listener = (m) => setMsgs([...m]);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  if (msgs.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {msgs.map((m) => (
        <div
          key={m.id}
          className={`flex items-start gap-2.5 px-4 py-3 rounded-xl shadow-lift text-sm font-semibold min-w-[220px] max-w-xs pointer-events-auto animate-fade-up ${
            m.variant === "success"
              ? "bg-white border border-green-200 text-green-800"
              : "bg-white border border-red-200 text-red-700"
          }`}
        >
          {m.variant === "success" ? (
            <CheckCircle size={16} className="text-green-600 shrink-0 mt-0.5" />
          ) : (
            <XCircle size={16} className="text-red-500 shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{m.text}</span>
          <button
            onClick={() => notify(_msgs.filter((x) => x.id !== m.id))}
            className="shrink-0 text-steel-400 hover:text-steel-600 transition"
            aria-label="ปิด"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
