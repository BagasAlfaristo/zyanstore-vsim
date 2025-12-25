export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    await requireUser(req);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const service = searchParams.get("service") ?? "default";

  const offers = await prisma.offerPreset.findMany({
    where: { service, active: true },
    orderBy: [{ sortOrder: "asc" }, { price: "asc" }, { country: "asc" }],
    take: 50,
  });

  return NextResponse.json({ ok: true, offers });
}
