import jwt, { type JwtPayload } from "jsonwebtoken";
import type { Secret } from "jsonwebtoken";

const SECRET: Secret = (() => {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error("Missing JWT_SECRET in .env");
  return s;
})();

type AuthPayload = JwtPayload & { userId: string };

function hasUserId(p: JwtPayload): p is AuthPayload {
  return typeof (p as Record<string, unknown>).userId === "string";
}

export function signToken(userId: string): string {
  const payload: AuthPayload = { userId };
  return jwt.sign(payload, SECRET, { expiresIn: "30d" });
}

export function verifyToken(token: string): AuthPayload {
  const decoded = jwt.verify(token, SECRET);

  if (typeof decoded === "string" || !decoded || typeof decoded !== "object") {
    throw new Error("Invalid token payload");
  }

  const payload = decoded as JwtPayload;

  if (!hasUserId(payload)) {
    throw new Error("Invalid token payload: missing userId");
  }

  return payload;
}
