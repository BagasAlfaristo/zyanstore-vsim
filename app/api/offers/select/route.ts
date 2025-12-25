export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function POST(req: Request) {
  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const presetId = String(body.presetId ?? "");
  if (!presetId) return NextResponse.json({ error: "Missing presetId" }, { status: 400 });

  const preset = await prisma.offerPreset.findFirst({
    where: { id: presetId, active: true },
  });
  if (!preset) return NextResponse.json({ error: "Preset not found" }, { status: 404 });

  const draft = await prisma.orderDraft.create({
    data: {
      userId: user.id,
      presetId: preset.id,
      service: preset.service,
      country: preset.country,
      operator: preset.operator,
      price: preset.price,
      status: "SELECTED",
    },
  });

  return NextResponse.json({ ok: true, draftId: draft.id });
}
