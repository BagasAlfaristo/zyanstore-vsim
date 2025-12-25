// app/api/discord/order/[id]/cancel/route.ts

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { cancelOrder } from "@/lib/5sim";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // --- Auth ---
  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
  });

  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (order.status !== "PENDING") {
    return NextResponse.json({ error: "Cannot cancel now" }, { status: 409 });
  }

  // Pakai reservedCredits dari order (tanpa hardcode).
  const credits = order.reservedCredits;

  await prisma.$transaction(async (tx) => {
    try {
      await cancelOrder(order.providerOrderId);
    } catch {
      // ignore error cancel ke provider
    }

    await tx.order.update({
      where: { id: order.id },
      data: { status: "CANCELED" },
    });

    if (credits > 0) {
      await tx.wallet.update({
        where: { userId: user.id },
        data: {
          reserved: { decrement: credits },
        },
      });
    }

    await tx.ledger.create({
      data: {
        userId: user.id,
        delta: 0,
        reason: "RELEASE_CANCELED",
        refType: "order",
        refId: order.id,
      },
    });
  });

  return NextResponse.json({ ok: true });
}
