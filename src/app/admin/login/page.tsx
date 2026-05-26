"use client";
import { useState, FormEvent, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";

function LoginForm() {
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (res.ok) {
        const next = searchParams.get("next") ?? "/admin";
        // Use full navigation so the apex→www redirect (if any) follows
        // cleanly with the freshly-set cookie attached.
        window.location.assign(next);
      } else {
        setError("รหัสผ่านไม่ถูกต้อง");
        setLoading(false);
      }
    } catch {
      setError("เกิดข้อผิดพลาด กรุณาลองอีกครั้ง");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-sm bg-white rounded-2xl shadow-lift p-8 space-y-6 animate-fade-up"
    >
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-safety-600 text-white flex items-center justify-center shrink-0">
          <ShieldCheck size={22} />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-steel-400">
            Admin Console
          </p>
          <h1 className="text-xl font-bold text-steel-900 leading-tight">
            VR Safety Training
          </h1>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-sm font-semibold text-steel-700"
        >
          รหัสผ่าน
        </label>
        <input
          id="password"
          type="password"
          required
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="กรอกรหัสผ่าน"
          className="w-full px-3.5 py-2.5 rounded-xl border border-steel-200 bg-steel-50 text-steel-900 text-sm outline-none focus:ring-2 focus:ring-safety-500 focus:border-safety-500 transition"
        />
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-safety-600 hover:bg-safety-700 disabled:opacity-60 text-white font-semibold text-sm rounded-xl transition active:scale-95"
      >
        {loading ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
      </button>
    </form>
  );
}

export default function AdminLoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-steel-50">
      <Suspense fallback={<div className="text-steel-400">โหลด…</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
