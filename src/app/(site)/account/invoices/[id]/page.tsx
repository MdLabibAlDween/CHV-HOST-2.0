import Link from "next/link";
import { notFound } from "next/navigation";
import { backend, CREDIT_TOPUP_PREFIX } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, fmtMoney, StatusBadge } from "@/components/PortalUi";
import { Steps } from "@/components/Steps";
import { InvoicePayPicker, type PayOption } from "@/components/PortalForms";
import { zinipayConfigured } from "@/lib/zinipay";
import { epsConfigured } from "@/lib/eps";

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
  eps_setup: "EPS payment is not available right now. Please use another payment method or contact support.",
};

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string; paid?: string; error?: string; payment?: string; topup?: string }>;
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
  const [allTxs, methods] = await Promise.all([
    b.transactions(c.clientId).catch(() => []),
    b.paymentMethods().catch(() => []),
  ]);
  const txs = allTxs.filter((t) => t.invoiceId === inv.id);
  const methodName = (gateway: string) => methods.find((m) => m.module === gateway)?.name ?? (gateway || "—");
  const isTopUp = inv.items.length > 0 && inv.items.every((it) => it.description.startsWith(CREDIT_TOPUP_PREFIX));
  const zpReady = zinipayConfigured();
  const epsReady = await epsConfigured();
  const ziniAvailable = zpReady || b.kind === "demo";

  // Payment dropdown: ZiniPay (bKash) and EPS (cards, bank & mobile wallets). The gateway
  // chosen on the invoice (e.g. at checkout) comes first and is selected by default, and
  // only that gateway's pay button is shown.
  const balanceText = fmtMoney(inv.balance, inv.currencyPrefix);
  const payOptions: PayOption[] = [];
  if (ziniAvailable) {
    payOptions.push({
      id: "zinipay",
      label: "ZiniPay (bKash)",
      button: `Pay ${balanceText} with bKash`,
      action: `/account/invoices/${inv.id}/pay`,
      note:
        b.kind === "demo" && !zpReady
          ? "Demo mode: this marks the invoice paid without taking money."
          : "You pay with bKash on ZiniPay's secure page, then come straight back here.",
    });
  }
  if (epsReady) {
    payOptions.push({
      id: "eps",
      label: "EPS — Cards, bank & mobile wallets",
      button: `Pay ${balanceText} with Card / Bank / Mobile Wallet (EPS)`,
      action: `/account/invoices/${inv.id}/eps`,
      note: "You pay by card, bank or mobile wallet on EPS's secure page, then come straight back here.",
    });
  }
  const wanted = inv.paymentMethod.toLowerCase();
  const defaultPay = payOptions.find((o) => o.id === wanted)?.id ?? payOptions[0]?.id ?? "";
  const orderedPay = defaultPay ? [...payOptions].sort((a, b) => (a.id === defaultPay ? -1 : b.id === defaultPay ? 1 : 0)) : payOptions;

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
          {unpaid ? "Payment received. It can take a minute to show here." : isTopUp ? "Payment received. The amount has been added to your account credit." : "Payment received. Thank you! Your service is being set up."}
        </p>
      ) : null}
      {notice ? <p className="mb-6 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-ink">{notice}</p> : null}
      {isTopUp ? (
        <p className="mb-6 rounded-xl border border-blue-400/40 bg-blue-600/10 px-4 py-3 text-sm text-ink">
          {unpaid
            ? "This invoice adds funds to your account credit. As soon as it is paid, the amount is added to your credit balance automatically."
            : "This top-up invoice is paid. The amount is added to your account credit balance."}
        </p>
      ) : null}

      <div className="rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-heading">Invoice #{inv.id}</h1>
            <p className="mt-1 text-sm text-ink-dim">
              Issued {fmtDate(inv.date)} · due {fmtDate(inv.dueDate)}
              {inv.datePaid ? ` · paid ${fmtDate(inv.datePaid)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={inv.status} />
            <Link href={`/print/invoice/${inv.id}`} className="btn btn-ghost !px-4 !py-1.5 text-xs">
              Print / PDF
            </Link>
          </div>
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

        {inv.notes ? (
          <div className="border-t border-line px-6 py-4">
            <p className="text-xs font-semibold tracking-wider text-ink-dim uppercase">Notes</p>
            <p className="mt-1 text-sm whitespace-pre-wrap text-ink">{inv.notes}</p>
          </div>
        ) : null}

        {unpaid ? (
          <div className="border-t border-line p-6">
            {orderedPay.length ? (
              <>
                <InvoicePayPicker options={orderedPay} defaultId={defaultPay} />
                <div className="mt-5 flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/payments/pay-with-eps.png"
                    width={1600}
                    height={275}
                    alt="Pay with EPS (Easy Payment System): Visa, Mastercard, American Express, Nagad, Rocket and others"
                    className="h-auto w-full max-w-xl rounded-xl"
                  />
                </div>
              </>
            ) : (
              <p className="rounded-xl border border-warn/30 bg-warn/5 px-4 py-3 text-center text-sm text-ink-dim">
                Online payment is being set up. Please contact support to pay this invoice for now.
              </p>
            )}
          </div>
        ) : null}
      </div>

      {txs.length ? (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold text-heading">Payments on this invoice</h2>
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-line text-xs text-ink-dim uppercase">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Method</th>
                  <th className="p-4">Transaction ID</th>
                  <th className="p-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {txs.map((t) => (
                  <tr key={t.id} className="border-b border-line last:border-0">
                    <td className="p-4 text-xs whitespace-nowrap text-ink-dim">{fmtDate(t.date)}</td>
                    <td className="p-4 text-xs text-ink-dim">{methodName(t.gateway)}</td>
                    <td className="p-4 font-mono text-xs break-all text-ink-dim">{t.transid || "—"}</td>
                    <td className="p-4 text-right font-mono text-good">
                      {t.amountIn > 0 ? fmtMoney(t.amountIn, inv.currencyPrefix) : fmtMoney(t.amountOut, inv.currencyPrefix)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link href="/account/invoices" className="text-blue-400 hover:text-heading">← All invoices</Link>
        <Link href="/account/transactions" className="text-blue-400 hover:text-heading">Transactions</Link>
        <Link href="/account/add-funds" className="text-blue-400 hover:text-heading">Add funds</Link>
      </div>
    </div>
  );
}
