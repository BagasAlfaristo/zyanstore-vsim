import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();

    const { id: userId } = await params;

    const body = await req.json().catch(() => ({}));
    const delta = Number(body.delta);
    const reason = String(body.reason || "ADMIN_ADJUST");

    if (!Number.isInteger(delta) || delta === 0) {
      return NextResponse.json(
        { ok: false, error: "delta harus integer dan bukan 0" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        include: { wallet: true },
      });
      if (!user) throw new Error("NOT_FOUND");

      const wallet =
        user.wallet ??
        (await tx.wallet.create({
          data: { userId, balance: 0, reserved: 0 },
        }));

      const nextBalance = wallet.balance + delta;
      if (nextBalance < 0) {
        return { ok: false as const, error: "Balance tidak boleh minus" };
      }

      const updatedWallet = await tx.wallet.update({
        where: { userId },
        data: { balance: nextBalance },
      });

      await tx.ledger.create({
        data: {
          userId,
          delta,
          reason,
          refType: "ADMIN",
          refId: null,
        },
      });

      await tx.adminLog.create({
        data: {
          action: "ADJUST_BALANCE",
          actorId: null,
          targetId: userId,
          meta: { delta, reason, before: wallet.balance, after: nextBalance },
        },
      });

      return { ok: true as const, wallet: updatedWallet };
    });

    if (!result.ok) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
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
