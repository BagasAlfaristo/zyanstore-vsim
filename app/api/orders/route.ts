// app/api/orders/route.ts

export const runtime = "nodejs";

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

  const body = await req.json().catch(() => ({} as any));
  const presetId = String(body.presetId ?? "");

  if (!presetId) {
    return NextResponse.json({ error: "Missing presetId" }, { status: 400 });
  }

  const preset = await prisma.offerPreset.findFirst({
    where: { id: presetId, active: true },
  });

  if (!preset) {
    return NextResponse.json({ error: "Preset not found" }, { status: 404 });
  }

  // ⭐ PATOKAN: cara hitung kredit dari harga preset
  // Sekarang: kredit = ceil(preset.price), minimal 1
  const credits = Math.max(Math.ceil(preset.price), 1);

  try {
    const order = await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: { userId: user.id },
        select: { balance: true, reserved: true },
      });

      const balance = wallet?.balance ?? 0;
      const reserved = wallet?.reserved ?? 0;
      const available = balance - reserved;

      if (available < credits) {
        throw new Error("INSUFFICIENT_CREDITS");
      }

      // Naikkan reserved
      if (wallet) {
        await tx.wallet.update({
          where: { userId: user.id },
          data: {
            reserved: { increment: credits },
          },
        });
      } else {
        await tx.wallet.create({
          data: {
            userId: user.id,
            balance: 0,
            reserved: credits,
          },
        });
      }

      // Buat order manual
      const newOrder = await tx.order.create({
        data: {
          userId: user.id,
          provider: "manual",
          product: preset.service,
          country: preset.country,
          operator: preset.operator,
          reservedCredits: credits,
          status: "PENDING",
        } as any,
      });

      await tx.ledger.create({
        data: {
          userId: user.id,
          delta: 0,
          reason: "RESERVE_ORDER",
          refType: "order",
          refId: newOrder.id,
        },
      });

      return newOrder;
    });

    return NextResponse.json({ ok: true, orderId: order.id });
  } catch (e: any) {
    if (String(e?.message) === "INSUFFICIENT_CREDITS") {
      return NextResponse.json(
        {
          ok: false,
          error: "Not enough credits",
          required: credits,
        },
        { status: 402 }
      );
    }

    console.error(e);
    return NextResponse.json({ ok: false, error: "Server error" }, { status: 500 });
  }
}
