import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { LEGACY_PROJECT_IDS } from "@/lib/constants/legacy-projects";

export function middleware(request: NextRequest) {
  const match = request.nextUrl.pathname.match(/^\/projects\/([^/]+)(\/.*)?$/);
  if (!match) return NextResponse.next();

  const legacyId = match[1]!;
  const suffix = match[2] ?? "/board";
  const targetId = LEGACY_PROJECT_IDS[legacyId];
  if (!targetId) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = `/projects/${targetId}${suffix}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: "/projects/:path*",
};
