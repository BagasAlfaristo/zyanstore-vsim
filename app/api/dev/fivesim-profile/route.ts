// app/api/dev/fivesim-profile/route.ts
// 👉 Dev only, jangan lupa proteksi / hapus di production

import { NextResponse } from "next/server";
import { getFiveSimProfile } from "@/lib/5sim";
import { requireUser } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    // optional, kalau mau cuma user login yang bisa cek
    await requireUser(req);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const profile = await getFiveSimProfile();
    return NextResponse.json({ ok: true, profile });
  } catch (e: any) {
    console.error("5sim profile error:", e);
    return NextResponse.json(
      {
        ok: false,
        error: e?.message ?? "5sim error",
        status: e?.status ?? 500,
      },
      { status: 500 }
    );
  }
}
