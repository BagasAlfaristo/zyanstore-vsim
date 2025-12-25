// app/api/discord/order/[id]/route.ts

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { checkOrder, finishOrder } from "@/lib/5sim";
import { DEFAULT_ORDER_TTL_MS } from "@/lib/discordRules";

// Ambil kode 4–8 digit dari SMS
function extractCode(text: string): string | null {
  const m = text.match(/\b(\d{4,8})\b/);
  return m?.[1] ?? null;
}

export async function GET(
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
    include: { sms: true },
  });

  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Semua debit/kredit pakai angka ini (tanpa hardcode)
  const credits = order.reservedCredits;

  // --- Cek expire ---
  const now = new Date();
  const fallbackExpires = new Date(order.createdAt.getTime() + DEFAULT_ORDER_TTL_MS);
  const exp = order.expiresAt ?? fallbackExpires;

  if (order.status === "PENDING" && now > exp) {
    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { status: "EXPIRED" },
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
          reason: "RELEASE_EXPIRED",
          refType: "order",
          refId: order.id,
        },
      });
    });

    const updated = await prisma.order.findUnique({
      where: { id: order.id },
      include: { sms: true },
    });

    return NextResponse.json(updated);
  }

  // --- Kalau masih PENDING & belum ada sms di DB, cek ke 5sim sekali ---
  if (order.status === "PENDING" && order.sms.length === 0) {
    try {
      const r = await checkOrder(order.providerOrderId);
      const smsList = Array.isArray(r?.sms) ? r.sms : [];

      let received = false;

      if (smsList.length > 0) {
        const s = smsList[0];
        const text = String(s?.text ?? "");
        const code = extractCode(text);

        await prisma.$transaction(async (tx) => {
          await tx.smsMessage.create({
            data: {
              orderId: order.id,
              sender: s?.sender ?? null,
              text,
              code,
              receivedAt: s?.date ? new Date(s.date) : new Date(),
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
              reason: "CHARGE_SUCCESS",
              refType: "order",
              refId: order.id,
            },
          });
        });

        received = true;
      }

      // Best-effort: finish order in 5sim after OTP received.
      if (received) {
        try {
          await finishOrder(order.providerOrderId);
        } catch {
          // ignore provider finish error
        }
      }
    } catch {
      // Error ke provider diabaikan, client boleh hit endpoint ini lagi
    }
  }

  const fresh = await prisma.order.findUnique({
    where: { id: order.id },
    include: { sms: true },
  });

  return NextResponse.json(fresh);
}
