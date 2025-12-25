import { cookies } from "next/headers";

export async function requireAdmin() {
  const token = (await cookies()).get("admin")?.value;
  if (token !== "1") throw new Error("UNAUTHORIZED");
}
