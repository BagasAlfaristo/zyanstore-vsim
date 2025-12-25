import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();

    const { id } = await params;

    const body = await req.json().catch(() => ({}));

    const role = body.role as "USER" | "ADMIN" | undefined;
    const status = body.status as "ACTIVE" | "SUSPENDED" | undefined;

    if (role && !["USER", "ADMIN"].includes(role))
      return NextResponse.json(
        { ok: false, error: "Role invalid" },
        { status: 400 }
      );

    if (status && !["ACTIVE", "SUSPENDED"].includes(status))
      return NextResponse.json(
        { ok: false, error: "Status invalid" },
        { status: 400 }
      );

    const updated = await prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({
        where: { id },
        include: { wallet: true },
      });
      if (!before) throw new Error("NOT_FOUND");

      const after = await tx.user.update({
        where: { id },
        data: {
          ...(role ? { role } : {}),
          ...(status ? { status } : {}),
        },
        include: { wallet: true },
      });

      await tx.adminLog.create({
        data: {
          action: "UPDATE_USER",
          actorId: null,
          targetId: id,
          meta: { before, after },
        },
      });

      return after;
    });

    return NextResponse.json({ ok: true, user: updated });
  } catch (e: any) {
    if (String(e?.message).includes("UNAUTHORIZED")) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      );
    }
    console.error(e);
    return NextResponse.json(
      { ok: false, error: "Server error" },
      { status: 500 }
    );
  }
}
