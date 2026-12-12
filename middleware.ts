import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { canAccessBackOfficePath } from "./lib/back-office-access";
import type { Role } from "./lib/auth";

const SESSION_COOKIE = "pos_session";
const REFRESH_COOKIE = "pos_refresh";

// Gate for /app/*. A valid access token passes. An expired one still passes when a refresh
// cookie exists: the page then refreshes silently on its first API call. Real authorisation
// happens in every API route, so this is only a UX gate. The access token's role is also
// checked against the back-office sitemap, so a restricted workspace cannot be opened by URL.
export async function middleware(req: NextRequest) {
  const access = req.cookies.get(SESSION_COOKIE)?.value;
  const hasRefresh = Boolean(req.cookies.get(REFRESH_COOKIE)?.value);
  let role: Role | null = null;
  let permissions: string[] | undefined;
  let isHeadOffice = false;
  if (access && process.env.JWT_SECRET) {
    try {
      const { payload } = await jwtVerify(access, new TextEncoder().encode(process.env.JWT_SECRET));
      role = (payload.role as Role | undefined) ?? null;
      permissions = Array.isArray(payload.permissions) ? (payload.permissions as string[]) : undefined;
      isHeadOffice = payload.isHeadOffice === true;
    } catch {
      role = null;
    }
  }
  if (!role && !hasRefresh) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  const path = req.nextUrl.pathname;
  if (role) {
    const subject = { role, permissions, isHeadOffice };
    if (path.startsWith("/app/back-office") && !canAccessBackOfficePath(subject, path)) {
      return NextResponse.redirect(new URL("/app/back-office/overview", req.url));
    }
    if (path.startsWith("/app/pos") && !canAccessBackOfficePath(subject, path)) {
      return NextResponse.redirect(new URL("/app/profile", req.url));
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ["/app/:path*"] };
