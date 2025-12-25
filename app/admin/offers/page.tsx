"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type OfferPreset = {
  id: string;
  service: string;
  country: string;
  operator: string;
  price: number;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export default function AdminOffersPage() {
  const router = useRouter();

  const [service, setService] = useState("default");
  const [offers, setOffers] = useState<OfferPreset[]>([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  // create form
  const [country, setCountry] = useState("");
  const [operator, setOperator] = useState("");
  const [price, setPrice] = useState<number>(1);
  const [sortOrder, setSortOrder] = useState<number>(0);
  const [active, setActive] = useState(true);

  const qs = useMemo(() => new URLSearchParams({ service }).toString(), [service]);

  async function load() {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch(`/api/admin/offers?${qs}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed");
      setOffers(Array.isArray(data.offers) ? data.offers : []);
    } catch (e: any) {
      setErr(e?.message || "Error");
    } finally {
      setLoading(false);
    }
  }

  async function create() {
    setErr("");
    try {
      const res = await fetch(`/api/admin/offers`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service, country, operator, price, sortOrder, active }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed");
      setCountry("");
      setOperator("");
      setPrice(1);
      setSortOrder(0);
      setActive(true);
      await load();
    } catch (e: any) {
      setErr(e?.message || "Error");
    }
  }

  async function patch(id: string, patch: Partial<OfferPreset>) {
    setErr("");
    try {
      const res = await fetch(`/api/admin/offers/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed");
      setOffers((prev) => prev.map((x) => (x.id === id ? data.offer : x)));
    } catch (e: any) {
      setErr(e?.message || "Error");
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete preset ini?")) return;
    setErr("");
    try {
      const res = await fetch(`/api/admin/offers/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed");
      setOffers((prev) => prev.filter((x) => x.id !== id));
    } catch (e: any) {
      setErr(e?.message || "Error");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service]);

  return (
    <div className="min-h-screen bg-white text-black">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">Offer Presets</h1>
            <p className="text-sm text-neutral-600 mt-1">
              Admin isi manual opsi region/operator/price. User cuma pilih salah satu.
            </p>
          </div>
          <button
            onClick={() => router.push("/admin")}
            className="border border-neutral-300 rounded-lg px-3 py-2 text-sm hover:bg-neutral-100 transition"
          >
            Back
          </button>
        </div>

        <div className="mt-6 grid gap-4">
          {/* Controls */}
          <div className="border border-neutral-200 rounded-xl p-4">
            <div className="text-sm font-medium">Service</div>
            <div className="mt-2 flex flex-wrap gap-2 items-center">
              <input
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="w-48 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm"
                placeholder="default"
              />
              <button
                onClick={load}
                disabled={loading}
                className="border border-neutral-300 rounded-lg px-3 py-2 text-sm hover:bg-neutral-100 transition disabled:opacity-60"
              >
                {loading ? "Loading..." : "Reload"}
              </button>
            </div>
          </div>

          {/* Create */}
          <div className="border border-neutral-200 rounded-xl p-4">
            <div className="text-sm font-medium">Add preset</div>
            <div className="mt-3 grid md:grid-cols-5 gap-2">
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm"
                placeholder="country (e.g. indonesia)"
              />
              <input
                value={operator}
                onChange={(e) => setOperator(e.target.value)}
                className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm"
                placeholder="operator (e.g. virtual53)"
              />
              <input
                type="number"
                min={0.01}
                step={0.01}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm"
                placeholder="price"
              />
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm"
                placeholder="sort"
              />
              <div className="flex gap-2 items-center">
                <button
                  onClick={() => setActive((v) => !v)}
                  className={`rounded-lg px-3 py-2 text-sm transition border ${
                    active ? "bg-black text-white border-black" : "bg-white border-neutral-300 hover:bg-neutral-100"
                  }`}
                  type="button"
                >
                  {active ? "Active" : "Inactive"}
                </button>
                <button
                  onClick={create}
                  className="rounded-lg bg-black text-white px-3 py-2 text-sm hover:bg-neutral-800 transition"
                >
                  Add
                </button>
              </div>
            </div>

            {err ? <div className="mt-3 text-sm text-red-600">{err}</div> : null}
          </div>

          {/* List */}
          <div className="border border-neutral-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-neutral-200 flex items-center justify-between">
              <div className="text-sm font-medium">Presets</div>
              <div className="text-xs text-neutral-600">{offers.length} items</div>
            </div>

            <div className="divide-y divide-neutral-200">
              {offers.map((o) => (
                <div key={o.id} className="p-4 grid md:grid-cols-6 gap-2 items-center">
                  <div className="text-sm font-medium">{o.country}</div>
                  <div className="text-sm text-neutral-700">{o.operator}</div>

                  <div className="text-sm">
                    <span className="text-neutral-600">price</span>{" "}
                    <input
                      className="w-24 ml-2 rounded-lg border border-neutral-300 px-2 py-1 text-sm"
                      type="number"
                      step={0.01}
                      value={o.price}
                      onChange={(e) => patch(o.id, { price: Number(e.target.value) } as any)}
                    />
                  </div>

                  <div className="text-sm">
                    <span className="text-neutral-600">sort</span>{" "}
                    <input
                      className="w-20 ml-2 rounded-lg border border-neutral-300 px-2 py-1 text-sm"
                      type="number"
                      value={o.sortOrder}
                      onChange={(e) => patch(o.id, { sortOrder: Number(e.target.value) } as any)}
                    />
                  </div>

                  <div>
                    <button
                      onClick={() => patch(o.id, { active: !o.active } as any)}
                      className={`rounded-lg px-3 py-2 text-sm transition border ${
                        o.active ? "bg-black text-white border-black" : "bg-white border-neutral-300 hover:bg-neutral-100"
                      }`}
                    >
                      {o.active ? "Active" : "Inactive"}
                    </button>
                  </div>

                  <div className="flex justify-end">
                    <button
                      onClick={() => remove(o.id)}
                      className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 transition"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}

              {offers.length === 0 ? (
                <div className="p-4 text-sm text-neutral-600">Belum ada preset. Tambahkan di atas.</div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
