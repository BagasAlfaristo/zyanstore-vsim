"use client";

import { useEffect, useMemo, useState } from "react";
import { apiOrThrow, getToken } from "@/lib/client";
import { Button, Card, Header, Page, SectionTitle } from "../_components/ui";

type HistoryOrder = {
  id: string;
  phone: string;
  status: string;
  createdAt: string;
  expiresAt: string | null;
  country: string;
  operator: string;
  sms: Array<{ code?: string | null; text: string }>;
};

const DEFAULT_TTL_MS = 10 * 60 * 1000; // fallback: createdAt + 10 minutes

function getExpiresAtMs(o: HistoryOrder): number {
  if (o.expiresAt) return new Date(o.expiresAt).getTime();
  return new Date(o.createdAt).getTime() + DEFAULT_TTL_MS;
}

function latestSmsCode(o: HistoryOrder): string {
  const last = o.sms?.length ? o.sms[o.sms.length - 1] : null;
  return (last?.code ?? "") || "";
}

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryOrder[]>([]);
  const [err, setErr] = useState("");

  async function load() {
    setErr("");
    try {
      const data = await apiOrThrow<{ items: HistoryOrder[] }>("/api/discord/orders");
      setItems(data.items);
    } catch (e: any) {
      setErr(e.message || "Error");
    }
  }

  useEffect(() => {
    if (!getToken()) window.location.href = "/";
    load();
  }, []);

  const rows = useMemo(() => {
    const done = new Set(["EXPIRED", "CANCELED", "FINISHED"]);
    const nowMs = Date.now();

    return items
      // History = expired by timer OR status done
      .filter((o) => done.has(o.status) || getExpiresAtMs(o) <= nowMs)
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [items]);

  return (
    <Page>
      <Header
        title="History"
        subtitle="Daftar order yang selesai"
        right={
          <a href="/dashboard">
            <Button size="sm" variant="outline">
              Back
            </Button>
          </a>
        }
      />

      <Card className="mt-6 p-6">
        <SectionTitle>History</SectionTitle>

        {err && (
          <div className="mt-4 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-800">
            {err}
          </div>
        )}

        <div className="mt-4 overflow-auto rounded-xl border border-neutral-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-neutral-600 border-b border-neutral-200 bg-neutral-50">
                <th className="py-2 pr-4">Country</th>
                <th className="py-2 pr-4">Phone</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Created At</th>
                <th className="py-2 pr-4">Code</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const isExpired = getExpiresAtMs(o) <= Date.now();
                const displayStatus = isExpired ? "EXPIRED" : o.status;
                return (
                <tr key={o.id} className="border-b border-neutral-200">
                  <td className="py-2 pr-4">{o.country}</td>
                  <td className="py-2 pr-4 font-medium">{o.phone}</td>
                  <td className="py-2 pr-4">{displayStatus}</td>
                  <td className="py-2 pr-4">{new Date(o.createdAt).toLocaleString()}</td>
                  <td className="py-2 pr-4 font-mono">{latestSmsCode(o)}</td>
                </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td className="py-6 text-neutral-600" colSpan={5}>
                    Belum ada order.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-xs text-neutral-600">Tip: buat order baru di Dashboard.</p>
      </Card>
    </Page>
  );
}
