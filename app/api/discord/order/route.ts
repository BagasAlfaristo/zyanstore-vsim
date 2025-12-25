// app/api/discord/order/route.ts

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import {
  buyDiscordActivation,
  cancelOrder as cancelFiveSimOrder,
} from "@/lib/5sim";

import {
  DEFAULT_ORDER_TTL_MS,
  DISCORD_RESERVED_CREDITS,
  MAX_ACTIVE_NUMBERS,
} from "@/lib/discordRules";

async function countActiveOrders(userId: string) {
  const now = new Date();
  const createdThreshold = new Date(now.getTime() - DEFAULT_ORDER_TTL_MS);

  return prisma.order.count({
    where: {
      userId,
      status: { in: ["PENDING", "RECEIVED"] },
      OR: [
        { expiresAt: { gt: now } },
        { expiresAt: null, createdAt: { gt: createdThreshold } },
      ],
    },
  });
}

export async function POST(req: Request) {
  // --- Auth ---
  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({} as any));

  const country = String(body.country ?? "").trim();
  const operator = (String(body.operator ?? "any").trim() || "any") as string;

  if (!country) {
    return NextResponse.json({ error: "Missing country" }, { status: 400 });
  }

  // --- RULE: max active numbers ---
  // Active = belum expired & status PENDING/RECEIVED.
  const activeCount = await countActiveOrders(user.id);
  if (activeCount >= MAX_ACTIVE_NUMBERS) {
    return NextResponse.json(
      {
        error: "Active numbers limit reached",
        limit: MAX_ACTIVE_NUMBERS,
      },
      { status: 409 }
    );
  }

  // --- STEP 1: pre-check saldo di luar transaksi (cepat) ---
  const wallet = await prisma.wallet.findUnique({
    where: { userId: user.id },
  });

  const balance = wallet?.balance ?? 0;
  const reserved = wallet?.reserved ?? 0;
  const available = balance - reserved;

  if (available < DISCORD_RESERVED_CREDITS) {
    return NextResponse.json(
      {
        error: "Not enough credits",
        available,
        required: DISCORD_RESERVED_CREDITS,
      },
      { status: 402 } // Payment Required
    );
  }

  // --- STEP 2: beli nomor di 5sim + simpan order dalam transaksi ---
  let act: any = null;

  try {
    // Beli nomor di 5sim
    act = await buyDiscordActivation(country, operator);

    // 5sim kadang balikin response non-JSON / string (mis. "no free phones") dengan status 200.
    // Guard ini mencegah prisma error (providerOrderId missing) dan memberi pesan yang lebih jelas ke UI.
    if (!act || typeof act !== "object" || !("id" in act) || !("phone" in act)) {
      const raw = typeof act === "string" ? act : "Provider returned invalid response";
      const msg = String(raw);
      if (msg.toLowerCase().includes("no free phones")) {
        return NextResponse.json(
          { error: "No free phones right now. Please try again." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: msg || "Provider error" },
        { status: 502 }
      );
    }

    // Extra safety: ensure id/phone are present
    const providerOrderId = Number((act as any).id);
    const phone = String((act as any).phone || "");
    if (!Number.isFinite(providerOrderId) || !phone) {
      return NextResponse.json(
        { error: "Provider returned invalid response. Please try again." },
        { status: 502 }
      );
    }

    const order = await prisma.$transaction(async (tx) => {
      // Guard: max active numbers (race-safe)
      const now = new Date();
      const createdThreshold = new Date(now.getTime() - DEFAULT_ORDER_TTL_MS);
      const activeInTx = await tx.order.count({
        where: {
          userId: user.id,
          status: { in: ["PENDING", "RECEIVED"] },
          OR: [
            { expiresAt: { gt: now } },
            { expiresAt: null, createdAt: { gt: createdThreshold } },
          ],
        },
      });

      if (activeInTx >= MAX_ACTIVE_NUMBERS) {
        throw new Error("TOO_MANY_ACTIVE");
      }

      // Baca wallet lagi di dalam transaksi (buat antisipasi race condition)
      const current = await tx.wallet.findUnique({
        where: { userId: user.id },
        select: { balance: true, reserved: true },
      });

      const curBalance = current?.balance ?? 0;
      const curReserved = current?.reserved ?? 0;
      const curAvailable = curBalance - curReserved;

      // Guard kalau saldo kepotong order lain di tengah²
      if (curAvailable < DISCORD_RESERVED_CREDITS) {
        throw new Error("INSUFFICIENT_CREDITS");
      }

      // Naikkan reserved
      if (current) {
        await tx.wallet.update({
          where: { userId: user.id },
          data: {
            reserved: { increment: DISCORD_RESERVED_CREDITS },
          },
        });
      } else {
        await tx.wallet.create({
          data: {
            userId: user.id,
            balance: 0,
            reserved: DISCORD_RESERVED_CREDITS,
          },
        });
      }

      // Simpan order
      const newOrder = await tx.order.create({
        data: {
          userId: user.id,
          provider: "5sim",
          providerOrderId: providerOrderId,
          phone: phone,
          country,
          operator,
          product: "discord",
          status: "PENDING",
          expiresAt: act.expires ? new Date(act.expires) : null,
          reservedCredits: DISCORD_RESERVED_CREDITS, // jumlah kredit yang di-reserve
        },
      });

      // Catat di ledger (delta 0 karena baru reserve)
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

    return NextResponse.json({
      orderId: order.id,
      phone: order.phone,
    });
  } catch (e: any) {
    // Kalau sudah sempat beli di 5sim, cancel supaya saldo provider balik
    if (act?.id) {
      try {
        await cancelFiveSimOrder(act.id);
      } catch {
        // best-effort, abaikan kalau gagal
      }
    }

    if (String(e?.message) === "TOO_MANY_ACTIVE") {
      return NextResponse.json(
        {
          error: "Active numbers limit reached",
          limit: MAX_ACTIVE_NUMBERS,
        },
        { status: 409 }
      );
    }

    if (String(e?.message) === "INSUFFICIENT_CREDITS") {
      return NextResponse.json(
        {
          error: "Not enough credits",
          required: DISCORD_RESERVED_CREDITS,
        },
        { status: 402 }
      );
    }

    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
