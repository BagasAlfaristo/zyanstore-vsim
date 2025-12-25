export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminFromCookie } from "@/lib/adminAuth";

export async function GET(req: Request) {
  try {
    await requireAdminFromCookie();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const service = searchParams.get("service") ?? "default";

  const offers = await prisma.offerPreset.findMany({
    where: { service },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ ok: true, offers });
}

export async function POST(req: Request) {
  try {
    await requireAdminFromCookie();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));

  const service = String(body.service ?? "default");
  const country = String(body.country ?? "").trim();
  const operator = String(body.operator ?? "").trim();
  const price = Number(body.price ?? 0);
  const active = Boolean(body.active ?? true);
  const sortOrder = Number(body.sortOrder ?? 0);

  if (!country || !operator || !Number.isFinite(price) || price <= 0) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const offer = await prisma.offerPreset.create({
    data: { service, country, operator, price, active, sortOrder },
  });

  return NextResponse.json({ ok: true, offer });
}
