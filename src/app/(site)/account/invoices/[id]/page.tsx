import Link from "next/link";
import { notFound } from "next/navigation";
import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, fmtMoney, StatusBadge } from "@/components/PortalUi";
import { Steps } from "@/components/Steps";
import { PaymentLogos } from "@/components/PaymentLogos";
import { zinipayConfigured } from "@/lib/zinipay";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  cancelled: "Payment was cancelled. Your invoice is still open, so you can try again any time.",
  failed: "The payment did not go through. No money was taken. Please try again or use another method.",
  pending: "Your payment is still being confirmed. This page updates once it clears, usually within a few minutes.",
  error: "We could not confirm this payment yet. If money was taken, it will be matched shortly; contact support if it is not.",
  unavailable: "The payment service is not responding right now. Please try again in a moment.",
  busy: "Too many attempts. Please wait a minute and try again.",
  currency: "Online payment is available for BDT invoices. Please contact support to pay this invoice.",
  setup: "Online payment is being set up. Please contact support to pay this invoice for now.",
};

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string; paid?: string; error?: string; payment?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const invoiceId = Number(id);
  const c = await requireCustomer(`/account/invoices/${id}`);
  const b = backend();
  const inv = Number.isInteger(invoiceId) ? await b.invoice(c.clientId, invoiceId) : null;
  if (!inv) notFound();
  const unpaid = inv.status === "Unpaid";
  const key = sp.error ?? sp.payment;
  const notice = key ? NOTICES[key] : undefined;

  return (
    <div className="max-w-3xl">
      {sp.new ? (
        <div className="mb-8">
          <Steps step={3} />
          <p className="mt-6 rounded-xl border border-good/40 bg-good/10 px-4 py-3 text-sm text-ink">
            Order placed. {unpaid ? "Pay this invoice and your service will be set up automatically." : ""}
          </p>
        </div>
      ) : null}
      {sp.paid ? (
        <p className="mb-6 rounded-xl border border-good/40 bg-good/10 px-4 py-3 text-sm text-ink">
          {unpaid ? "Payment received. It can take a minute to show here." : "Payment received. Thank you! Your service is being set up."}
        </p>
      ) : null}
      {notice ? <p className="mb-6 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-ink">{notice}</p> : null}

      <div className="rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-heading">Invoice #{inv.id}</h1>
            <p className="mt-1 text-sm text-ink-dim">Issued {fmtDate(inv.date)} · due {fmtDate(inv.dueDate)}</p>
          </div>
          <StatusBadge status={inv.status} />
        </div>

        <table className="w-full text-sm">
          <tbody>
            {inv.items.map((it, i) => (
              <tr key={i} className="border-b border-line">
                <td className="px-6 py-3 text-ink">{it.description}</td>
                <td className="px-6 py-3 text-right font-mono text-heading">{fmtMoney(it.amount, inv.currencyPrefix)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="space-y-1.5 p-6 text-sm">
          <div className="flex justify-between"><dt className="text-ink-dim">Subtotal</dt><dd className="font-mono text-heading">{fmtMoney(inv.subtotal, inv.currencyPrefix)}</dd></div>
          {inv.tax > 0 ? <div className="flex justify-between"><dt className="text-ink-dim">Tax</dt><dd className="font-mono text-heading">{fmtMoney(inv.tax, inv.currencyPrefix)}</dd></div> : null}
          {inv.credit > 0 ? <div className="flex justify-between"><dt className="text-ink-dim">Credit applied</dt><dd className="font-mono text-heading">-{fmtMoney(inv.credit, inv.currencyPrefix)}</dd></div> : null}
          <div className="flex justify-between border-t border-line pt-3 text-base">
            <dt className="font-semibold text-heading">{unpaid ? "Balance due" : "Total"}</dt>
            <dd className="font-mono text-xl font-bold text-heading">{fmtMoney(unpaid ? inv.balance : inv.total, inv.currencyPrefix)}</dd>
          </div>
        </dl>

        {unpaid ? (
          <div className="border-t border-line p-6">
            <form action={`/account/invoices/${inv.id}/pay`} method="post">
              <button className="btn btn-primary w-full !py-3.5 text-base">
                Pay {fmtMoney(inv.balance, inv.currencyPrefix)} now
              </button>
            </form>
            <div className="mt-4 flex flex-col items-center gap-3">
              <PaymentLogos />
              <p className="text-center text-xs text-ink-dim">
                {b.kind === "demo" && !zinipayConfigured()
                  ? "Demo mode: this marks the invoice paid without taking money."
                  : "Pay securely with bKash, Nagad, Rocket or card through ZiniPay. You come straight back here when it is done."}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <Link href="/account/invoices" className="mt-6 inline-block text-sm text-blue-400 hover:text-heading">← All invoices</Link>
    </div>
  );
}
