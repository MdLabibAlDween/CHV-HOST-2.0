import { NextResponse, type NextRequest } from "next/server";

/** One address for search engines and login cookies: www.chvhost.com -> chvhost.com. */
export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  if (host === "www.chvhost.com") {
    const url = new URL(req.nextUrl.pathname + req.nextUrl.search, "https://chvhost.com");
    return NextResponse.redirect(url, 308);
  }
  return NextResponse.next();
}

export const config = {
  // skip static files; everything else is checked
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|brand/).*)"],
};
