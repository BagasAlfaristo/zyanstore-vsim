// app/api/discord/orders/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function GET(req: Request) {
  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const items = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      sms: {
        // SmsMessage tidak punya createdAt di schema, jadi pakai receivedAt.
        orderBy: { receivedAt: "asc" },
      },
    },
  });

  return NextResponse.json({ items });
}
