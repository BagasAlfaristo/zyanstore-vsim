"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { api, apiOrThrow, getToken } from "@/lib/client";
import { Button, Card, Header, Page, SectionTitle } from "../_components/ui";

type SmsMessage = {
  id: string;
  sender: string | null;
  text: string;
  code: string | null;
  receivedAt: string;
};

type TopNumberOption = {
  country: string;
  operator: string;
  product: string;
  cost: number;
  count: number;
  rate?: number;
  reservedCredits: number;
};

type Order = {
  id: string;
  phone: string;
  status: string;
  country: string;
  operator: string;
  product: string;
  expiresAt: string | null;
  createdAt: string;
  reservedCredits: number;
  chargedCredits: number;
  sms: SmsMessage[];
};

type MeResponse = {
  user: { id: string; email: string | null };
  wallet: { balance: number; reserved: number; available: number };
  orders: Order[];
};

const DEFAULT_TTL_MS = 10 * 60 * 1000; // fallback: createdAt + 10 minutes
const MAX_ACTIVE_NUMBERS = 5;

function getExpiresAtMs(o: Order): number {
  if (o.expiresAt) return new Date(o.expiresAt).getTime();
  return new Date(o.createdAt).getTime() + DEFAULT_TTL_MS;
}

function formatCountdown(msLeft: number): string {
  const clamped = Math.max(0, Math.floor(msLeft / 1000));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;

  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  if (h > 0) return `${h}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

function latestSmsCode(o: Order): string {
  const last = o.sms?.length ? o.sms[o.sms.length - 1] : null;
  return last?.code ?? "";
}

export default function DashboardPage() {
  const [data, setData] = useState<MeResponse | null>(null);
  const dataRef = useRef<MeResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [topOptions, setTopOptions] = useState<TopNumberOption[]>([]);
  const [topLoading, setTopLoading] = useState(false);
  const [topError, setTopError] = useState<string | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const pollLock = useRef(false);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  async function loadMe(opts?: { silent?: boolean; clearError?: boolean }) {
    const silent = Boolean(opts?.silent);
    const clearError = opts?.clearError ?? !silent;
    try {
      if (!silent) setLoading(true);
      if (clearError) setError(null);
      const body = await apiOrThrow<MeResponse>("/api/me");
      setData(body);
    } catch (e: any) {
      console.error(e);
      setError(e?.message ?? "Failed to load data");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  async function loadTopNumbers() {
    try {
      setTopLoading(true);
      setTopError(null);
      const qs = new URLSearchParams({
        // enforced on backend too
        maxPrice: "3",
        inStock: "1",
      });
      const body = await apiOrThrow<{ ok: boolean; options: TopNumberOption[] }>(
        `/api/numbers/top?${qs.toString()}`
      );
      setTopOptions(Array.isArray(body?.options) ? body.options : []);
    } catch (e: any) {
      console.error(e);
      setTopError(e?.message ?? "Failed to load statistic");
    } finally {
      setTopLoading(false);
    }
  }

  useEffect(() => {
    if (!getToken()) {
      window.location.href = "/";
      return;
    }
    void loadMe();
    void loadTopNumbers();
  }, []);

  // Countdown timer tick
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Auto refresh pending orders every 10 seconds (best-effort)
  useEffect(() => {
    const t = window.setInterval(async () => {
      if (!getToken()) return;
      if (pollLock.current) return;

      const current = dataRef.current;
      const pending = current?.orders?.filter((o) => o.status === "PENDING") ?? [];
      if (pending.length === 0) return;

      pollLock.current = true;
      try {
        // This endpoint:
        // - checks expiry
        // - checks OTP
        // - auto charge on OTP
        await Promise.allSettled(
          pending.map((o) => api(`/api/discord/order/${o.id}`, { method: "GET" }))
        );
        await loadMe({ silent: true, clearError: false });
      } catch {
        // best-effort: ignore auto refresh errors
      } finally {
        pollLock.current = false;
      }
    }, 10_000);

    return () => window.clearInterval(t);
  }, []);

  const wallet = data?.wallet;
  const availableBalance = (wallet?.balance ?? 0) - (wallet?.reserved ?? 0);

  const { activeOrders, historyOrders } = useMemo(() => {
    const orders = Array.isArray(data?.orders) ? data!.orders : [];
    // ✅ Active: belum expired & status PENDING/RECEIVED
    const activeStatuses = new Set(["PENDING", "RECEIVED"]);

    const active = orders.filter(
      (o) => activeStatuses.has(o.status) && getExpiresAtMs(o) > nowMs
    );

    // ✅ History: semua yang sudah expired (by timer) atau status done
    const done = new Set(["EXPIRED", "CANCELED", "FINISHED"]);
    const history = orders
      .filter((o) => done.has(o.status) || getExpiresAtMs(o) <= nowMs)
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return { activeOrders: active, historyOrders: history };
  }, [data, nowMs]);

  const disableBuyByActiveLimit = activeOrders.length >= MAX_ACTIVE_NUMBERS;

  async function createOrderFor(countryValue: string, operatorValue: string) {
    try {
      setCreating(true);
      setError(null);

      await apiOrThrow<{ orderId: string; phone: string }>(
        "/api/discord/order",
        {
          method: "POST",
          body: JSON.stringify({ country: countryValue, operator: operatorValue }),
        }
      );

      // ✅ no popup. Cukup refresh data.
      await loadMe({ silent: true, clearError: false });
      // best-effort refresh statistic list juga
      await loadTopNumbers();
    } catch (e: any) {
      console.error(e);
      setError(e?.message ?? "Failed to buy number");
      // Requirement: if buy fails → show error and refresh statistic list
      await loadTopNumbers();
      await loadMe({ silent: true, clearError: false });
    } finally {
      setCreating(false);
    }
  }

  async function cancelActiveOrder(orderId: string) {
    try {
      setError(null);
      await apiOrThrow<{ ok: boolean }>(`/api/discord/order/${orderId}/cancel`, {
        method: "POST",
      });
      await loadMe({ silent: true, clearError: false });
      await loadTopNumbers();
    } catch (e: any) {
      console.error(e);
      setError(e?.message ?? "Failed to cancel order");
      await loadMe({ silent: true, clearError: false });
    }
  }

  return (
    <Page>
      <Header title="Dashboard" subtitle="OTP Discord" />

      {error ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {loading && !data ? <p className="mt-6 text-sm">Loading...</p> : null}

      {!loading && data ? (
        <div className="mt-6 grid gap-4">
          {/* INFORMATION */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-3">
              <SectionTitle>Information</SectionTitle>
            </div>

            <div className="mt-4 grid gap-2 text-sm">
              <div className="flex items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white px-3 py-2">
                <div className="text-neutral-600">Email</div>
                <div className="font-medium break-all text-right">
                  {data.user.email ?? "-"}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white px-3 py-2">
                <div className="text-neutral-600">Balance (Available)</div>
                <div className="font-semibold text-right">{availableBalance}</div>
              </div>
            </div>
          </Card>

          {/* STATISTIC */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-3">
              <SectionTitle>Statistic</SectionTitle>
              {topLoading ? (
                <div className="text-xs text-neutral-600">Loading...</div>
              ) : null}
            </div>

            {topError ? (
              <div className="mt-4 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-800">
                {topError}
              </div>
            ) : null}

            <div className="mt-4 overflow-auto rounded-xl border border-neutral-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-neutral-600 border-b border-neutral-200 bg-neutral-50">
                    <th className="py-2 pr-4 pl-3">Country</th>
                    <th className="py-2 pr-4">Rate</th>
                    <th className="py-2 pr-4">Buy</th>
                  </tr>
                </thead>
                <tbody>
                  {topOptions.map((o, idx) => {
                    const required = Number.isFinite(o.reservedCredits)
                      ? o.reservedCredits
                      : 0;
                    const disabled =
                      creating ||
                      disableBuyByActiveLimit ||
                      availableBalance < required;

                    return (
                      <tr
                        key={`${o.country}-${o.operator}-${idx}`}
                        className="border-b border-neutral-200"
                      >
                        <td className="py-2 pr-4 pl-3 font-medium">{o.country}</td>
                        <td className="py-2 pr-4">{o.rate != null ? `${o.rate}%` : "-"}</td>
                        <td className="py-2 pr-4">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={disabled}
                            onClick={() => void createOrderFor(o.country, o.operator)}
                          >
                            Buy
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                  {topOptions.length === 0 && !topLoading ? (
                    <tr>
                      <td
                        className="py-6 text-neutral-600 pl-3"
                        colSpan={3}
                      >
                        No statistic available.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>

          {/* ACTIVE NUMBER */}
          <Card className="p-6">
            <SectionTitle>Active Number</SectionTitle>

            <div className="mt-4 overflow-auto rounded-xl border border-neutral-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-neutral-600 border-b border-neutral-200 bg-neutral-50">
                    <th className="py-2 pr-4 pl-3">Country</th>
                    <th className="py-2 pr-4">Number</th>
                    <th className="py-2 pr-4">OTP</th>
                    <th className="py-2 pr-4">Expired</th>
                    <th className="py-2 pr-4">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {activeOrders.map((o) => {
                    const code = latestSmsCode(o);
                    const expMs = getExpiresAtMs(o);
                    const left = expMs - nowMs;
                    const canCancel = o.status === "PENDING";
                    return (
                      <tr key={o.id} className="border-b border-neutral-200">
                        <td className="py-2 pr-4 pl-3">{o.country}</td>
                        <td className="py-2 pr-4 font-medium">{o.phone}</td>
                        <td className="py-2 pr-4 font-mono">
                          {code ? code : "Waiting…"}
                        </td>
                        <td className="py-2 pr-4 font-mono">
                          {formatCountdown(left)}
                        </td>
                        <td className="py-2 pr-4">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={creating || !canCancel}
                            onClick={() => void cancelActiveOrder(o.id)}
                          >
                            Cancel
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                  {activeOrders.length === 0 ? (
                    <tr>
                      <td className="py-6 text-neutral-600 pl-3" colSpan={5}>
                        No active numbers.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>

          {/* HISTORY */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-3">
              <SectionTitle>History</SectionTitle>
            </div>

            <div className="mt-4 overflow-auto rounded-xl border border-neutral-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-neutral-600 border-b border-neutral-200 bg-neutral-50">
                    <th className="py-2 pr-4 pl-3">Country</th>
                    <th className="py-2 pr-4">Phone</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Created At</th>
                    <th className="py-2 pr-4">Code</th>
                  </tr>
                </thead>
                <tbody>
                  {historyOrders.map((o) => {
                    const code = latestSmsCode(o);
                    const isExpired = getExpiresAtMs(o) <= nowMs;
                    const displayStatus = isExpired ? "EXPIRED" : o.status;
                    return (
                      <tr key={o.id} className="border-b border-neutral-200">
                        <td className="py-2 pr-4 pl-3">{o.country}</td>
                        <td className="py-2 pr-4 font-medium">{o.phone}</td>
                        <td className="py-2 pr-4">{displayStatus}</td>
                        <td className="py-2 pr-4">
                          {new Date(o.createdAt).toLocaleString()}
                        </td>
                        <td className="py-2 pr-4 font-mono">{code}</td>
                      </tr>
                    );
                  })}
                  {historyOrders.length === 0 ? (
                    <tr>
                      <td className="py-6 text-neutral-600 pl-3" colSpan={5}>
                        No history.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}
    </Page>
  );
}
