// lib/5sim.ts

const FIVESIM_BASE_URL = process.env.FIVESIM_BASE_URL ?? "https://5sim.net/v1";

function getFiveSimToken(): string {
  const token = process.env.FIVESIM_API_KEY || process.env.FIVESIM_TOKEN;
  if (!token) {
    // Biar errornya jelas pas di server log
    throw new Error(
      "Missing 5SIM API token. Set FIVESIM_API_KEY (or FIVESIM_TOKEN) in your .env"
    );
  }
  return token;
}

// Guest endpoints (mis. /guest/prices) tidak membutuhkan token.
// Helper ini dipakai supaya fitur yang memakai guest endpoint tetap bisa jalan
// walau token belum diset (mis. saat dev/testing UI).
function getFiveSimTokenOptional(): string | null {
  return process.env.FIVESIM_API_KEY || process.env.FIVESIM_TOKEN || null;
}

export class FiveSimError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FiveSimError";
    this.status = status;
    this.body = body;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

async function fiveSimGet<T>(path: string, query?: Query): Promise<T> {
  const url = new URL(FIVESIM_BASE_URL + path);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const token = getFiveSimToken();

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  const text = await res.text();
  let data: any = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const message =
      typeof data === "string"
        ? data
        : data?.message || `5sim request failed with status ${res.status}`;
    throw new FiveSimError(message, res.status, data);
  }

  return data as T;
}

// =========================
// Types berdasarkan docs 5sim
// =========================

export interface FiveSimSms {
  created_at: string;
  date: string;
  sender: string;
  text: string;
  code?: string | null;
}

export interface FiveSimOrder {
  id: number;
  phone: string;
  product: string;
  country: string;
  operator?: string;
  price: number;
  status: string; // PENDING, RECEIVED, FINISHED, CANCELED, TIMEOUT, BANNED, ...
  expires: string;
  created_at: string;
  sms: FiveSimSms[] | null;
  forwarding: boolean;
  forwarding_number: string;
}

export interface FiveSimProfile {
  id: number;
  email: string;
  balance: number;
  rating: number;
  frozen_balance: number;
  vendor?: string;
  default_country?: {
    name: string;
    iso: string;
    prefix: string;
  };
  default_operator?: {
    name: string;
  };
}

// =========================
// Helpers
// =========================

function normalizeCountry(country: string): string {
  // 5sim pakai slug negara macam "england", "russia", dsb :contentReference[oaicite:0]{index=0}
  return country.trim().toLowerCase();
}

function normalizeOperator(operator: string): string {
  const op = operator.trim().toLowerCase();
  return op || "any"; // sesuai docs: "any" = bebas operator :contentReference[oaicite:1]{index=1}
}

export interface BuyActivationOptions {
  maxPrice?: number; // maxPrice query param (optional) :contentReference[oaicite:2]{index=2}
  reuse?: boolean;
  forwarding?: boolean;
  forwardingNumber?: string;
  voice?: boolean;
  ref?: string;
}

// =========================
// Public API yang dipakai endpoints kamu
// =========================

// ⭐ PATOKAN PRODUCT DISCORD:
// - Default: "discord"
// - Bisa override via env: FIVESIM_PRODUCT_DISCORD
export async function buyDiscordActivation(
  country: string,
  operator: string = "any",
  opts?: BuyActivationOptions
): Promise<FiveSimOrder> {
  const product = process.env.FIVESIM_PRODUCT_DISCORD || "discord";

  const path = `/user/buy/activation/${normalizeCountry(
    country
  )}/${normalizeOperator(operator)}/${product}`;

  const query: Query = {};

  if (opts?.maxPrice !== undefined) {
    query.maxPrice = opts.maxPrice;
  }
  if (opts?.reuse) query.reuse = 1;
  if (opts?.forwarding) query.forwarding = 1;
  if (opts?.forwardingNumber) query.number = opts.forwardingNumber;
  if (opts?.voice) query.voice = 1;
  if (opts?.ref) query.ref = opts.ref;

  return fiveSimGet<FiveSimOrder>(path, query);
}

// Check order (Get SMS) :contentReference[oaicite:3]{index=3}
export async function checkOrder(id: number | string): Promise<FiveSimOrder> {
  const path = `/user/check/${id}`;
  return fiveSimGet<FiveSimOrder>(path);
}

// Cancel order :contentReference[oaicite:4]{index=4}
export async function cancelOrder(id: number | string): Promise<FiveSimOrder> {
  const path = `/user/cancel/${id}`;
  return fiveSimGet<FiveSimOrder>(path);
}

// Optional: kalau nanti kamu mau pakai "finish" (selesaiin order di 5sim) :contentReference[oaicite:5]{index=5}
export async function finishOrder(id: number | string): Promise<FiveSimOrder> {
  const path = `/user/finish/${id}`;
  return fiveSimGet<FiveSimOrder>(path);
}

// =========================
// Prices (guest endpoint)
// =========================

// Ambil harga Discord dari 5sim (guest/prices)
// Dipakai oleh /api/numbers/top
export async function getDiscordPrices(product: string = "discord"): Promise<any> {
  const url = new URL(FIVESIM_BASE_URL + "/guest/prices");
  url.searchParams.set("product", product);

  const token = getFiveSimTokenOptional();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  // Guest endpoint: Authorization tidak wajib.
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url.toString(), {
    method: "GET",
    headers,
    cache: "no-store",
  });

  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const message =
      typeof data === "string"
        ? data
        : data?.message || `5sim prices failed with status ${res.status}`;
    throw new FiveSimError(message, res.status, data);
  }

  return data;
}

// Cek profil / saldo akun 5sim :contentReference[oaicite:6]{index=6}
export async function getFiveSimProfile(): Promise<FiveSimProfile> {
  const path = "/user/profile";
  return fiveSimGet<FiveSimProfile>(path);
}
