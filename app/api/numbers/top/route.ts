export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDiscordPrices } from "@/lib/5sim";
import { DISCORD_RESERVED_CREDITS } from "@/lib/discordRules";

type Option = {
  country: string;
  operator: string;
  product: string;
  cost: number;
  count: number;
  rate?: number;
  reservedCredits?: number;
};

function toNum(v: any): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

// Support 2 shapes:
// A) raw[country][product][operator] = { cost, count, rate }
// B) raw[country][operator] = { cost, count, rate } (common when /prices?product=xxx)
function flattenPrices(raw: any, product: string): Option[] {
  const out: Option[] = [];
  if (!raw || typeof raw !== "object") return out;

  // ✅ Shape C (your current case): raw[product][country][operator]
  // If raw has a key == product, unwrap one level and treat that as the base map.
  const base = (raw as any)[product] && typeof (raw as any)[product] === "object" ? (raw as any)[product] : raw;

  for (const [country, node] of Object.entries(base)) {
    if (!node || typeof node !== "object") continue;
    const asObj = node as any;

    // ✅ Shape A: base[country][product][operator]
    if (asObj[product] && typeof asObj[product] === "object") {
      const ops = asObj[product];
      for (const [operator, v] of Object.entries(ops as any)) {
        if (!v || typeof v !== "object") continue;
        const cost = toNum((v as any).cost);
        const count = toNum((v as any).count);
        const rate = (v as any).rate != null ? toNum((v as any).rate) : undefined;
        out.push({ country, operator, product, cost, count, rate });
      }
      continue;
    }

    // ✅ Shape B: base[country][operator] = { cost, count, rate }
    for (const [operator, v] of Object.entries(asObj)) {
      if (!v || typeof v !== "object") continue;
      if ((v as any).cost == null && (v as any).count == null) continue;

      const cost = toNum((v as any).cost);
      const count = toNum((v as any).count);
      const rate = (v as any).rate != null ? toNum((v as any).rate) : undefined;
      out.push({ country, operator, product, cost, count, rate });
    }
  }

  return out;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  const product = searchParams.get("product") ?? "discord";
  // "coin" di UI kita map ke `cost` dari 5sim.
  // Requirement: hanya tampilkan cost <= 3.
  // Kita tetap terima query maxPrice, tapi tidak boleh melebihi 3.
  const hardMaxPrice = 3;
  const requestedMaxPrice = toNum(searchParams.get("maxPrice") ?? String(hardMaxPrice));
  const maxPrice = Math.min(requestedMaxPrice || hardMaxPrice, hardMaxPrice);
  const inStock = (searchParams.get("inStock") ?? "1") === "1";
  const debug = (searchParams.get("debug") ?? "0") === "1";

  // ✅ DEV-only bypass auth untuk debug lewat address bar
  const isDevDebug = process.env.NODE_ENV === "development" && debug;

  if (!isDevDebug) {
    try {
      await requireUser(req);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // getDiscordPrices() hit endpoint /guest/prices?product=...
  // (default: discord). Kalau query param product diisi, kita forward ke wrapper.
  const raw = await getDiscordPrices(product);

  const all = flattenPrices(raw, product);

  const byRate = (a: Option, b: Option) => {
    const ar = a.rate ?? 0;
    const br = b.rate ?? 0;
    // sort utama: rate DESC
    if (br !== ar) return br - ar;
    // tie-break: cost ASC lalu count DESC
    return (a.cost - b.cost) || (b.count - a.count);
  };

  const strict = all
    .filter((x) => x.cost > 0 && x.cost <= maxPrice)
    .filter((x) => (inStock ? x.count > 0 : true))
    .sort(byRate)
    .slice(0, 5);

  // fallback: kalau strict kosong, ambil 5 termurah yang in-stock (abaikan maxPrice)
  const fallback = all
    // tetap enforce hardMaxPrice untuk requirement "<= 3"
    .filter((x) => x.cost > 0 && x.cost <= hardMaxPrice)
    .filter((x) => (inStock ? x.count > 0 : true))
    .sort(byRate)
    .slice(0, 5);

  const options = (strict.length > 0 ? strict : fallback).map((o) => ({
    ...o,
    reservedCredits: DISCORD_RESERVED_CREDITS,
  }));

  if (debug) {
    const countries = Object.keys(raw ?? {});
    return NextResponse.json({
      ok: true,
      debug: {
        product,
        maxPrice,
        inStock,
        isDevDebug,
        countriesCount: countries.length,
        sampleCountries: countries.slice(0, 5),
        allCount: all.length,
        strictCount: strict.length,
        fallbackCount: fallback.length,
        sampleAll: all.slice(0, 3),
      },
      options,
    });
  }

  return NextResponse.json({ ok: true, options });
}
