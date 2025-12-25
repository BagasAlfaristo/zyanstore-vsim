export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function GET(req: Request, ctx: { params: { id: string } }) {
  let me: any;
  try {
    me = await requireUser(req);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = String(ctx.params.id);

  const draft = await prisma.orderDraft.findFirst({
    where: { id, userId: me.id },
    include: { preset: true },
  });

  if (!draft) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ ok: true, draft });
}
