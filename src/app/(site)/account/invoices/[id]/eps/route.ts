import { NextResponse, type NextRequest } from "next/server";
import { logError } from "@/lib/error-log";
import { redirectTo } from "@/lib/redirect";
import { getCustomer } from "@/lib/session";
import { epsConfigured } from "@/lib/eps";
import { startEpsPayment } from "@/lib/payments";
import { allow, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Starts an EPS payment for an invoice the customer owns (POST from the invoice page).
 * EPS hosts the card / bank / wallet page and sends the customer back to
 * /payment/eps/return/[ref]; WHMCS is only updated over the API after EPS confirms payment.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const back = (q: string) => redirectTo(`/account/invoices/${id}?${q}`);
  const customer = await getCustomer();
  if (!customer) return redirectTo(`/login?next=/account/invoices/${id}`);
  if (!Number.isInteger(id)) return redirectTo("/account/invoices");
  const ip = clientIp(req.headers);
  if (!allow(`pay:${ip}`, 12, 60_000)) return back("error=busy");

  if (!(await epsConfigured())) return back("error=eps_setup");

  try {
    const r = await startEpsPayment(customer.clientId, id, req.nextUrl.origin, ip);
    if (r.ok) return NextResponse.redirect(r.url, 303);
    if (r.reason === "not-found") return redirectTo("/account/invoices");
    if (r.reason === "not-unpaid") return back("");
    return back(`error=${r.reason}`);
  } catch (e) {
    void logError("pay", "EPS payment could not start", e instanceof Error ? e.message : String(e));
    return back("error=unavailable");
  }
}

export function GET(req: NextRequest) {
  return redirectTo(req.nextUrl.pathname.replace(/\/eps$/, ""));
}
