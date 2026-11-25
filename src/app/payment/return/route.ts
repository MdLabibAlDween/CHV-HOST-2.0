import { NextResponse, type NextRequest } from "next/server";
import { settlePayment } from "@/lib/payments";

export const dynamic = "force-dynamic";

/**
 * ZiniPay sends the customer back here. Coming back proves nothing, so the payment is
 * verified with ZiniPay on the server before the invoice is marked paid.
 */
export async function GET(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get("ref") ?? "";
  const cancelled = req.nextUrl.searchParams.get("cancelled") === "1";
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(ref)) return NextResponse.redirect(new URL("/account/invoices", req.url), 303);

  let r: Awaited<ReturnType<typeof settlePayment>>;
  try {
    r = await settlePayment({ ref });
  } catch (e) {
    console.error(e);
    r = { state: "error" };
  }
  if (!r.invoiceId) return NextResponse.redirect(new URL("/account/invoices", req.url), 303);

  const q = r.state === "paid" ? "paid=1" : cancelled ? "payment=cancelled" : `payment=${r.state}`;
  return NextResponse.redirect(new URL(`/account/invoices/${r.invoiceId}?${q}`, req.url), 303);
}
