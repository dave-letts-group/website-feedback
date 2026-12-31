import { SignJWT, jwtVerify } from "jose";

const secret = () =>
  new TextEncoder().encode(
    process.env.JWT_SECRET || "change-me-in-production-please",
  );

/**
 * Names how the session was opened. Sessions from before password sign-in was
 * removed have no issuer, so they stop working and people sign in again.
 */
export const SESSION_ISSUER = "letts-auth";

export interface SessionPayload {
  adminId: string;
  tenantId: string;
  role: string;
  isSuperAdmin: boolean;
}

export async function createToken(payload: SessionPayload) {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(SESSION_ISSUER)
    .setExpirationTime("7d")
    .sign(secret());
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), {
      issuer: SESSION_ISSUER,
      algorithms: ["HS256"],
    });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}
