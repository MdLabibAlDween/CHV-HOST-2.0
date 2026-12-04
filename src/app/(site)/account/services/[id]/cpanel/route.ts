import type { NextRequest } from "next/server";
import { backend } from "@/lib/backend";
import { getCustomer } from "@/lib/session";
import { allow, clientIp } from "@/lib/rate-limit";
import { logError } from "@/lib/error-log";
import { redirectTo } from "@/lib/redirect";
import { autoPostPage, htmlResponse, messagePage } from "@/lib/handoff";
import { CPANEL_APPS, cpanelHost } from "@/lib/cpanel";

export const dynamic = "force-dynamic";

/**
 * One-time cPanel handoff. The customer opens this route, which checks ownership
 * and posts their own cPanel credentials straight to the server login form.
 * The password is never put in a URL or a log; the response is no-store.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const back = `/account/services/${id}`;
  const customer = await getCustomer();
  if (!customer) return redirectTo(`/login?next=${encodeURIComponent(`${back}/cpanel`)}`);
  if (!Number.isInteger(id) || id <= 0) return redirectTo("/account/services");

  const fail = (title: string, message: string) => htmlResponse(messagePage({ title, message, backHref: back }));
  if (!allow(`cpanel:${customer.clientId}:${clientIp(req.headers)}`, 20, 5 * 60_000)) {
    return fail("Too many requests", "Please wait a few minutes before opening cPanel again.");
  }

  let access;
  try {
    access = await backend().hostingAccess(customer.clientId, id);
  } catch (e) {
    void logError("cpanel login", "cPanel login could not start", `service ${id}: ${(e as Error).message}`);
    return fail("cPanel is unavailable", "We could not load this hosting service just now. Please try again in a minute.");
  }
  if (!access) return fail("Hosting login unavailable", "This service does not have a hosting login.");
  if (access.status !== "Active") {
    return fail("Service not active", `This service is ${access.status.toLowerCase()}, so cPanel login is not available.`);
  }
  if (!access.password) {
    return fail("cPanel password not set", "We do not have a cPanel password for this service yet. Please open a ticket and we will set it.");
  }

  const appKey = req.nextUrl.searchParams.get("app") ?? "";
  const appPath = Object.prototype.hasOwnProperty.call(CPANEL_APPS, appKey) ? CPANEL_APPS[appKey as keyof typeof CPANEL_APPS] : "";
  let host: string;
  try {
    host = cpanelHost(access);
  } catch {
    return fail("Hosting server unavailable", "The hosting server address is not valid. Please open a ticket.");
  }
  const action = new URL(`https://${host}:2083/login/`);
  if (appPath) action.searchParams.set("goto_uri", appPath);

  return htmlResponse(
    autoPostPage({
      title: "Opening cPanel",
      message: "Signing you in to cPanel. This only takes a moment.",
      action: action.toString(),
      fields: { user: access.username, pass: access.password, login: "Log in" },
      backHref: back,
    }),
  );
}

export function POST(req: NextRequest) {
  return redirectTo(req.nextUrl.pathname.replace(/\/cpanel$/, ""));
}
