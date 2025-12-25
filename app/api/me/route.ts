// app/api/me/route.ts

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: Request) {
  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const wallet = await prisma.wallet.findUnique({
    where: { userId: user.id },
  });

  const balance = wallet?.balance ?? 0;
  const reserved = wallet?.reserved ?? 0;
  const available = balance - reserved;

  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    include: {
      sms: {
        orderBy: { receivedAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    user: {
      id: user.id,
      email: (user as any).email ?? null,
    },
    wallet: {
      balance,
      reserved,
      available,
    },
    orders,
  });
}
