import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { DEFAULT_ORDER_TTL_MS } from "@/lib/discordRules";

export async function GET(req: Request) {
  const user = await requireUser(req);

  // Active = order belum expired & status PENDING/RECEIVED.
  // Fallback TTL jika expiresAt null: createdAt + 10 menit.
  const now = new Date();
  const createdThreshold = new Date(now.getTime() - DEFAULT_ORDER_TTL_MS);

  const activeOrders = await prisma.order.findMany({
    where: {
      userId: user.id,
      status: { in: ["PENDING", "RECEIVED"] },
      OR: [
        { expiresAt: { gt: now } },
        { expiresAt: null, createdAt: { gt: createdThreshold } },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      sms: {
        orderBy: { receivedAt: "asc" },
      },
    },
  });

  // Backward compatible: `active` tetap berisi item terbaru.
  return NextResponse.json({ active: activeOrders[0] ?? null, activeOrders });
}
