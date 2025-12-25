import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/lib/jwt";

export async function requireUser(req: Request) {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) throw new Error("Unauthorized");

  const token = auth.slice("Bearer ".length);
  const payload = verifyToken(token);

  const user = await prisma.user.findUnique({ where: { id: payload.userId } });
  if (!user) throw new Error("Unauthorized");
  return user;
}
