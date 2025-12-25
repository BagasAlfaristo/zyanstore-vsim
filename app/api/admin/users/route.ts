export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

export async function GET(req: Request) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();

    const users = await prisma.user.findMany({
      where: q ? { email: { contains: q, mode: "insensitive" } } : undefined,
      include: { wallet: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    return NextResponse.json({ ok: true, users });
} catch (e: any) {
  console.error(e);
  return NextResponse.json(
    { ok: false, error: String(e?.message ?? e) },
    { status: 500 }
  );
}
}
