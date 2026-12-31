import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { prisma } from "./db";
import { createToken, verifyToken, type SessionPayload } from "./session-token";

export { createToken, type SessionPayload };

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth-token")?.value;
  if (!token) return null;

  const jwt = await verifyToken(token);
  if (!jwt) return null;

  const admin = await prisma.admin.findUnique({
    where: { id: jwt.adminId },
    select: { role: true, isSuperAdmin: true },
  });

  if (!admin) return null;
  return { ...jwt, role: admin.role, isSuperAdmin: admin.isSuperAdmin };
}

export const authCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 60 * 60 * 24 * 7,
  path: "/",
};

/** Sign this person in on the response. */
export async function attachSession(
  response: NextResponse,
  admin: { id: string; tenantId: string; role: string; isSuperAdmin: boolean },
) {
  const token = await createToken({
    adminId: admin.id,
    tenantId: admin.tenantId,
    role: admin.role,
    isSuperAdmin: admin.isSuperAdmin,
  });
  response.cookies.set("auth-token", token, authCookie);
}

export function requireRole(session: SessionPayload, ...roles: string[]) {
  if (session.isSuperAdmin) return true;
  return roles.includes(session.role);
}

export function requireSuperAdmin(session: SessionPayload) {
  return session.isSuperAdmin === true;
}
