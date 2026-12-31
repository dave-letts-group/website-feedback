import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { accountFor } from "@/lib/accounts";
import { attachSession } from "@/lib/auth";
import { safeNext, verifiedIdentity } from "@/lib/identity";
import {
  COOKIE_OAUTH,
  attachLettsRefreshCookie,
  attachLettsSetupCookie,
  clearLettsOAuthCookie,
  exchangeLettsCode,
  fetchLettsUserInfo,
  lettsRedirectUri,
  signLettsSetupAssertion,
  verifyLettsOAuthState,
} from "@/lib/letts-auth";

/** Every way out of this route ends the sign-in attempt. */
function redirect(request: NextRequest, path: string) {
  const response = NextResponse.redirect(new URL(path, request.url));
  clearLettsOAuthCookie(response);
  return response;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const payload = await verifyLettsOAuthState(
    (await cookies()).get(COOKIE_OAUTH)?.value,
  );
  const next = safeNext(payload?.nx);

  const failed = (reason: string) =>
    redirect(
      request,
      `/admin/login?letts_error=${encodeURIComponent(reason)}` +
        (next ? `&next=${encodeURIComponent(next)}` : ""),
    );

  const oauthErr = params.get("error");
  if (oauthErr) return failed(oauthErr);

  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return failed("missing_code");
  if (!payload || payload.st !== state) return failed("invalid_state");

  const redirectUri = lettsRedirectUri();
  if (!redirectUri) return failed("config");

  let tokens;
  try {
    tokens = await exchangeLettsCode(code, redirectUri, payload.cv);
  } catch {
    return failed("token_exchange");
  }

  let profile;
  try {
    profile = await fetchLettsUserInfo(tokens.access_token);
  } catch {
    return failed("userinfo");
  }

  const identity = verifiedIdentity(profile);
  if (!identity) return failed("unverified");

  const finish = (response: NextResponse) => {
    if (tokens.refresh_token) {
      attachLettsRefreshCookie(response, tokens.refresh_token);
    }
    return response;
  };

  if (payload.intent === "invite") {
    if (!payload.it) return failed("invite_missing");
    const invitePage = (reason: string) =>
      redirect(
        request,
        `/invite/${encodeURIComponent(payload.it!)}?letts_error=${reason}`,
      );

    const invite = await prisma.invite.findUnique({
      where: { token: payload.it },
    });
    if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
      return invitePage("invalid_invite");
    }
    if (invite.email.trim().toLowerCase() !== identity.email) {
      return invitePage("email_mismatch");
    }
    if (await accountFor(identity)) return invitePage("exists");

    const [admin] = await prisma.$transaction([
      prisma.admin.create({
        data: {
          email: identity.email,
          lettsSub: identity.sub,
          name: identity.name,
          tenantId: invite.tenantId,
          role: invite.role,
        },
      }),
      prisma.invite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      }),
    ]);

    const response = redirect(request, "/admin");
    await attachSession(response, admin);
    return finish(response);
  }

  const admin = await accountFor(identity);
  if (admin === "conflict") return failed("account_conflict");

  if (admin) {
    const response = redirect(request, next || "/admin");
    await attachSession(response, admin);
    return finish(response);
  }

  // Someone new. Sign-up and the connect page can create their account.
  const connecting = next.startsWith("/connect/");
  if (payload.intent !== "setup" && !connecting) return failed("no_account");

  const response = redirect(request, connecting ? next : "/setup");
  attachLettsSetupCookie(response, await signLettsSetupAssertion(identity));
  // A session left by another account must not be used on the next page.
  response.cookies.delete("auth-token");
  return finish(response);
}
