import { NextResponse, type NextRequest } from "next/server";
import { logError } from "@/lib/error-log";
import { redirectTo } from "@/lib/redirect";
import { backend } from "@/lib/backend";
import { getCustomer } from "@/lib/session";
import { zinipayConfigured } from "@/lib/zinipay";
import { startPayment } from "@/lib/payments";
import { allow, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Starts payment for an invoice the customer owns (POST from the invoice page).
 * ZiniPay takes the payment (bKash, Nagad, Rocket, card) and sends the customer back
 * to /payment/return; WHMCS is only updated over the API, the customer never sees it.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const back = (q: string) => redirectTo(`/account/invoices/${id}?${q}`);
  const customer = await getCustomer();
  if (!customer) return redirectTo(`/login?next=/account/invoices/${id}`);
  if (!Number.isInteger(id)) return redirectTo("/account/invoices");
  if (!allow(`pay:${clientIp(req.headers)}`, 10, 60_000)) return back("error=busy");

  if (!zinipayConfigured()) {
    if (backend().kind === "demo") return redirectTo(`/account/invoices/${id}/demo-pay`);
    return back("error=setup");
  }

  try {
    const r = await startPayment(customer.clientId, id, req.nextUrl.origin);
    if (r.ok) return NextResponse.redirect(r.url, 303);
    if (r.reason === "not-found") return redirectTo("/account/invoices");
    if (r.reason === "not-unpaid") return back("");
    return back(`error=${r.reason}`);
  } catch (e) {
    void logError("pay", "payment could not start", e instanceof Error ? e.message : String(e));
    return back("error=unavailable");
  }
}

export function GET(req: NextRequest) {
  return redirectTo(req.nextUrl.pathname.replace(/\/pay$/, ""));
}
