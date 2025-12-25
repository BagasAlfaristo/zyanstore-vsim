"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);

    const r = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    setLoading(false);

    if (!r.ok) {
      const data = await r.json().catch(() => ({}));
      setErr(data?.error ?? "Login gagal");
      return;
    }

    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm border border-neutral-200 rounded-xl p-6 shadow-sm bg-white">
        <h1 className="text-xl font-semibold">Admin Login</h1>
        <p className="text-sm text-neutral-600 mt-1">
          Masuk untuk mengelola sistem.
        </p>

        <form onSubmit={onSubmit} className="mt-5 space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {err && (
            <div className="text-sm border border-neutral-300 rounded-lg p-2 text-neutral-700">
              {err}
            </div>
          )}

          <button
            disabled={loading}
            className="w-full bg-black text-white py-2 rounded-lg font-medium hover:bg-neutral-800 transition disabled:opacity-60"
          >
            {loading ? "Masuk..." : "Masuk"}
          </button>

          <div className="text-xs text-neutral-500">
            Tip: ganti <code>ADMIN_PASSWORD</code> di <code>.env</code>.
          </div>
        </form>
      </div>
    </div>
  );
}
