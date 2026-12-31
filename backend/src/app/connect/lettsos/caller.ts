import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getSession, requireRole } from "@/lib/auth";
import { COOKIE_SETUP, verifyLettsSetupAssertion } from "@/lib/letts-auth";
import type { VerifiedIdentity } from "@/lib/identity";

/** Who is connecting: someone with an account, or a verified person without one. */
export type Caller =
  | { kind: "member"; email: string; tenantId: string; canManage: boolean }
  | { kind: "new"; email: string; identity: VerifiedIdentity };

export async function connectCaller(): Promise<Caller | null> {
  const session = await getSession();
  if (session) {
    const admin = await prisma.admin.findUnique({
      where: { id: session.adminId },
      select: { email: true, tenantId: true },
    });
    if (!admin) return null;
    return {
      kind: "member",
      email: admin.email,
      // Their own team, even while a super admin is viewing a customer's.
      tenantId: admin.tenantId,
      canManage: requireRole(session, "owner", "admin"),
    };
  }
  const identity = await verifyLettsSetupAssertion(
    (await cookies()).get(COOKIE_SETUP)?.value,
  );
  return identity && { kind: "new", email: identity.email, identity };
}
