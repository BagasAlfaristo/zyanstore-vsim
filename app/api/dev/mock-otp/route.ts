// app/api/dev/mock-otp/route.ts

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function POST(req: Request) {
  // --- Auth ---
  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { orderId, code } = await req.json().catch(() => ({} as any));

  if (!orderId || !code) {
    return NextResponse.json(
      { error: "orderId & code required" },
      { status: 400 }
    );
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { sms: true },
  });

  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (order.status !== "PENDING") {
    return NextResponse.json(
      { error: "Order not PENDING" },
      { status: 409 }
    );
  }

  if (order.sms.length > 0) {
    return NextResponse.json(
      { error: "Order already has sms" },
      { status: 409 }
    );
  }

  const credits = order.reservedCredits;

  await prisma.$transaction(async (tx) => {
    await tx.smsMessage.create({
      data: {
        orderId: order.id,
        sender: "mock",
        text: `Your Discord verification code is ${code}`,
        code: String(code),
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "RECEIVED",
        chargedCredits: credits,
      },
    });

    if (credits > 0) {
      await tx.wallet.update({
        where: { userId: user.id },
        data: {
          reserved: { decrement: credits },
          balance: { decrement: credits },
        },
      });
    }

    await tx.ledger.create({
      data: {
        userId: user.id,
        delta: -credits,
        reason: "CHARGE_SUCCESS_MOCK",
        refType: "order",
        refId: order.id,
      },
    });
  });

  return NextResponse.json({ ok: true });
}
