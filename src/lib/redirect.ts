import { NextResponse } from "next/server";

/**
 * Redirect to a path on this site. The Location header stays relative, so it is
 * correct behind nginx (where the request URL is http://localhost:3000).
 */
export function redirectTo(path: string, status: 303 | 307 | 308 = 303) {
  if (!path.startsWith("/") || path.startsWith("//")) path = "/";
  return new NextResponse(null, { status, headers: { Location: path } });
}
