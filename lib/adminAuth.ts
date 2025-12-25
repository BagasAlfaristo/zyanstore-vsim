import { cookies } from "next/headers";

export async function requireAdminFromCookie() {
  const jar = await cookies(); // ✅ await (di versi Next kamu cookies() async)
  const isAdmin = jar.get("admin")?.value;

  if (!isAdmin) throw new Error("Unauthorized");
}
