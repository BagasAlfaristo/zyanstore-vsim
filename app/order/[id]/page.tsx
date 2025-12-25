"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiOrThrow, getToken } from "@/lib/client";
import { Badge, Button, Card, Header, Page, SectionTitle } from "../../_components/ui";

type Order = {
  id: string;
  phone: string;
  status: "PENDING" | "RECEIVED" | "CANCELED" | "EXPIRED" | "ERROR";
  country?: string;
  operator?: string;
  sms: Array<{ text: string; code?: string | null }>;
};

export default function OrderPage() {
  const params = useParams<{ id: string }>();
  const id = String(params.id);
  const router = useRouter();

  const [order, setOrder] = useState<Order | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const data = await apiOrThrow<Order>(`/api/discord/order/${id}`);
      setOrder(data);
      setErr("");
      return data;
    } catch (e: any) {
      setErr(e.message || "Error");
      return null;
    }
  }

  useEffect(() => {
    if (!getToken()) router.replace("/");
    let timer: any;

    (async () => {
      const first = await load();
      if (first?.status === "PENDING") {
        timer = setInterval(async () => {
          const d = await load();
          if (d && d.status !== "PENDING") clearInterval(timer);
        }, 3000);
      }
    })();

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function cancel() {
    if (!confirm("Cancel order ini?")) return;
    setBusy(true);
    try {
      await apiOrThrow(`/api/discord/order/${id}/cancel`, { method: "POST" });
      await load();
    } catch (e: any) {
      setErr(e.message || "Error");
    } finally {
      setBusy(false);
    }
  }

  async function newNumber() {
    setBusy(true);
    setErr("");
    try {
      // 1) cancel active (kalau id ini masih pending)
      if (order?.status === "PENDING") {
        await apiOrThrow(`/api/discord/order/${id}/cancel`, { method: "POST" });
      }
      // 2) create new order
      const created = await apiOrThrow<{ orderId: string; phone: string }>(
        "/api/discord/order",
        {
          method: "POST",
          // gunakan route yang sama dengan order ini (kalau ada), biar tombol "New Number" jalan.
          body: JSON.stringify({
            country: order?.country ?? "england",
            operator: order?.operator ?? "any",
          }),
        }
      );
      router.replace(`/order/${created.orderId}`);
    } catch (e: any) {
      setErr(e.message || "Error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Header
        title="Order"
        subtitle="Pantau OTP dan kelola order"
        right={
          <a href="/dashboard">
            <Button size="sm" variant="outline">Back</Button>
          </a>
        }
      />

      <Card className="mt-6 p-6">
        <SectionTitle>Order ID</SectionTitle>
        <div className="mt-1 break-all font-mono text-sm">{id}</div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-neutral-200 p-4">
            <div className="text-xs text-neutral-600">Phone</div>
            <div className="mt-1 text-lg font-semibold">{order?.phone ?? "..."}</div>
          </div>
          <div className="rounded-xl border border-neutral-200 p-4">
            <div className="text-xs text-neutral-600">Status</div>
            <div className="mt-1 flex items-center gap-2">
              <div className="text-lg font-semibold">{order?.status ?? "..."}</div>
              {order?.status ? <Badge>{order.status}</Badge> : null}
            </div>
          </div>
        </div>

        {order?.status === "PENDING" && (
          <div className="mt-4 text-sm text-neutral-700">
            Waiting OTP... (auto refresh tiap 3 detik)
          </div>
        )}

        {order?.status === "RECEIVED" && (
          <div className="mt-4 rounded-xl border border-neutral-200 p-4">
            <div className="text-xs text-neutral-600">OTP</div>
            <div className="mt-1 text-3xl font-bold tracking-widest">
              {order?.sms?.[0]?.code ?? "-"}
            </div>
            <div className="mt-2 text-xs text-neutral-600">
              {order?.sms?.[0]?.text}
            </div>
          </div>
        )}

        {err && (
          <div className="mt-4 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-800">
            {err}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => load()} disabled={busy}>
            Refresh
          </Button>

          {order?.status === "PENDING" && (
            <Button variant="outline" onClick={cancel} disabled={busy}>
              {busy ? "Working..." : "Cancel"}
            </Button>
          )}

          <Button variant="primary" onClick={newNumber} disabled={busy}>
            {busy ? "Working..." : "New Number"}
          </Button>
        </div>
      </Card>
    </Page>
  );
}
