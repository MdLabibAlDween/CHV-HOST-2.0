import { redirectTo } from "@/lib/redirect";
import { logError } from "@/lib/error-log";
import { settleEpsPayment } from "@/lib/payments";

export const dynamic = "force-dynamic";

/**
 * EPS sends the customer back here after payment (success, failure and cancel all land here).
 * Coming back proves nothing: the transaction is verified with EPS on the server and the
 * payment is recorded in WHMCS exactly once before the invoice page shows it as paid.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(ref)) return redirectTo("/account/invoices");

  let r: Awaited<ReturnType<typeof settleEpsPayment>>;
  try {
    r = await settleEpsPayment({ ref });
  } catch (e) {
    void logError("payment return", "payment could not be confirmed", e instanceof Error ? e.message : String(e));
    r = { state: "error" };
  }
  if (!r.invoiceId) return redirectTo("/account/invoices");

  const q =
    r.state === "paid"
      ? "paid=1"
      : r.state === "failed"
        ? "payment=failed"
        : r.state === "pending"
          ? "payment=pending"
          : "payment=error";
  return redirectTo(`/account/invoices/${r.invoiceId}?${q}`);
}
