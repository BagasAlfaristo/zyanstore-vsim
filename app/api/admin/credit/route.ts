import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function POST(req: Request) {
  const admin = await requireUser(req);
  if (admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { userId, amount } = await req.json();
  const amt = Number(amount);

  if (!userId || !Number.isInteger(amt) || amt === 0) {
    return NextResponse.json({ error: "userId & integer amount required" }, { status: 400 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.wallet.upsert({
      where: { userId },
      update: { balance: { increment: amt } },
      create: { userId, balance: amt, reserved: 0 },
    });

    await tx.ledger.create({
      data: { userId, delta: amt, reason: "ADMIN_ADJUST" },
    });
  });

  return NextResponse.json({ ok: true });
}
