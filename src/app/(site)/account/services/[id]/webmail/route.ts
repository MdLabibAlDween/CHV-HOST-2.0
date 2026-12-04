import type { NextRequest } from "next/server";
import { backend } from "@/lib/backend";
import { getCustomer } from "@/lib/session";
import { allow, clientIp } from "@/lib/rate-limit";
import { logError } from "@/lib/error-log";
import { redirectTo } from "@/lib/redirect";
import { autoPostPage, htmlResponse, messagePage } from "@/lib/handoff";
import { CpanelError, createWebmailSession } from "@/lib/cpanel";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[a-z0-9][a-z0-9._+-]*@[a-z0-9.-]+\.[a-z]{2,}$/i;

/**
 * One-time Webmail handoff. A cPanel API token creates a temporary Webmail
 * session, then a tiny auto-submitting form posts it to port 2096. No mailbox
 * password is needed or shown.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const back = `/account/services/${id}`;
  const customer = await getCustomer();
  if (!customer) {
    return redirectTo(`/login?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`);
  }
  if (!Number.isInteger(id) || id <= 0) return redirectTo("/account/services");

  const fail = (title: string, message: string) => htmlResponse(messagePage({ title, message, backHref: back }));
  if (!allow(`webmail:${customer.clientId}:${clientIp(req.headers)}`, 30, 5 * 60_000)) {
    return fail("Too many requests", "Please wait a few minutes before opening Webmail again.");
  }

  const email = (req.nextUrl.searchParams.get("email") ?? "").trim().toLowerCase() || undefined;
  if (email && !EMAIL_RE.test(email)) return fail("Invalid email address", "That email address is not valid.");

  let access;
  try {
    access = await backend().hostingAccess(customer.clientId, id);
  } catch (e) {
    void logError("webmail login", "Webmail login could not start", `service ${id}: ${(e as Error).message}`);
    return fail("Webmail is unavailable", "We could not load this hosting service just now. Please try again in a minute.");
  }
  if (!access) return fail("Webmail unavailable", "This service does not have Webmail.");
  if (access.status !== "Active") {
    return fail("Service not active", `This service is ${access.status.toLowerCase()}, so Webmail is not available.`);
  }

  try {
    const session = await createWebmailSession(access, email);
    return htmlResponse(
      autoPostPage({
        title: "Opening Webmail",
        message: email ? `Signing you in to ${email}.` : "Signing you in to Webmail. This only takes a moment.",
        action: `https://${session.host}:2096${session.token}/login`,
        fields: { session: session.session },
        backHref: back,
      }),
    );
  } catch (e) {
    if (e instanceof CpanelError) {
      if (e.message !== e.userMessage) {
        void logError("webmail login", e.userMessage, `service ${id}: ${e.message}`);
      }
      return fail("Webmail could not open", e.userMessage);
    }
    void logError("webmail login", "Webmail could not open", `service ${id}: ${(e as Error).message}`);
    return fail("Webmail could not open", "Webmail could not be opened just now. Please try again in a minute.");
  }
}

export function POST(req: NextRequest) {
  return redirectTo(req.nextUrl.pathname.replace(/\/webmail$/, ""));
}
