import { NextResponse, type NextRequest } from "next/server";
import { redirectTo } from "@/lib/redirect";
import { settlePayment } from "@/lib/payments";

export const dynamic = "force-dynamic";

/**
 * ZiniPay sends the customer back here. Coming back proves nothing, so the payment is
 * verified with ZiniPay on the server before the invoice is marked paid.
 */
export async function GET(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get("ref") ?? "";
  const cancelled = req.nextUrl.searchParams.get("cancelled") === "1";
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(ref)) return redirectTo("/account/invoices");

  let r: Awaited<ReturnType<typeof settlePayment>>;
  try {
    r = await settlePayment({ ref });
  } catch (e) {
    console.error(e);
    r = { state: "error" };
  }
  if (!r.invoiceId) return redirectTo("/account/invoices");

  const q = r.state === "paid" ? "paid=1" : cancelled ? "payment=cancelled" : `payment=${r.state}`;
  return redirectTo(`/account/invoices/${r.invoiceId}?${q}`);
}
