"use client";

import { useEffect, useState } from "react";

type Log = {
  id: string;
  action: string;
  actorId: string | null;
  targetId: string | null;
  meta: any;
  createdAt: string;
};

export default function AdminLogsPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const r = await fetch("/api/admin/logs", { credentials: "include" });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) return setErr(data?.error ?? "Gagal load logs");
      setLogs(data.logs);
    })();
  }, []);

  return (
    <div className="min-h-screen bg-white text-black">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Admin Logs</h1>
            <p className="text-sm text-neutral-600 mt-1">200 aktivitas terakhir.</p>
          </div>
          <a
            href="/admin/members"
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 transition"
          >
            Back
          </a>
        </div>

        {err && (
          <div className="mt-4 border border-neutral-300 rounded-lg p-3 text-sm">
            {err}
          </div>
        )}

        <div className="mt-6 border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200 text-sm font-medium">
            Logs
          </div>
          <div className="divide-y">
            {logs.map((l) => (
              <div key={l.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-medium text-sm">{l.action}</div>
                  <div className="text-xs text-neutral-600">
                    {new Date(l.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="text-xs text-neutral-600 mt-1">
                  target: {l.targetId ?? "-"} • actor: {l.actorId ?? "admin"}
                </div>
                <pre className="mt-2 text-xs border border-neutral-200 rounded-lg p-2 overflow-auto">
{JSON.stringify(l.meta, null, 2)}
                </pre>
              </div>
            ))}
            {logs.length === 0 && (
              <div className="p-4 text-sm text-neutral-600">No logs.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
