import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { safeNext } from "@/lib/identity";
import { verifyToken } from "@/lib/session-token";

function isGuestOnlyAuthPath(pathname: string) {
  return (
    pathname === "/setup" ||
    pathname === "/setup/" ||
    pathname === "/admin/login" ||
    pathname === "/admin/login/"
  );
}

export async function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;
  const token = request.cookies.get("auth-token")?.value;
  const signedIn = Boolean(token && (await verifyToken(token)));

  if (isGuestOnlyAuthPath(pathname)) {
    if (signedIn) {
      const next = safeNext(searchParams.get("next")) || "/admin";
      return NextResponse.redirect(new URL(next, request.url));
    }
    const response = NextResponse.next();
    if (token) response.cookies.delete("auth-token");
    return response;
  }

  if (pathname.startsWith("/admin") && !signedIn) {
    const login = new URL("/admin/login", request.url);
    const next = safeNext(pathname + search);
    if (next && next !== "/admin") login.searchParams.set("next", next);
    const response = NextResponse.redirect(login);
    if (token) response.cookies.delete("auth-token");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/setup", "/setup/"],
};
