import Link from "next/link";
import { backend, BackendError, type ClientDetails } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtMoney, PageTitle } from "@/components/PortalUi";
import { AddFundsForm } from "@/components/PortalForms";

export const metadata = { title: "Add funds", robots: { index: false } };

export default async function AddFundsPage() {
  const c = await requireCustomer("/account/add-funds");
  let client: ClientDetails | null = null;
  let problem = "";
  try {
    client = await backend().getClient(c.clientId);
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    problem = e.userMessage;
  }
  const prefix = client ? client.currencyPrefix || (client.currencyCode === "BDT" ? "৳" : `${client.currencyCode} `) : "৳";
  return (
    <div className="space-y-6">
      <PageTitle title="Add funds" />
      <p className="-mt-4 text-sm text-ink-dim">
        Add money to your account credit now and it is used automatically on your next invoices. You can pay the top-up invoice with bKash via ZiniPay, or by card, bank or mobile wallet via EPS.
      </p>
      {problem ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-ink-dim">{problem}</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <section className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="mb-1 font-semibold text-heading">Top up your account credit</h2>
            <p className="mb-5 text-sm text-ink-dim">Choose an amount. We create an invoice for it; once paid, the amount is added to your credit balance.</p>
            <AddFundsForm prefix={prefix} />
          </section>
          <aside className="space-y-4">
            <div className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs tracking-widest text-ink-dim uppercase">Current credit</p>
              <p className="mt-2 font-mono text-3xl font-bold text-heading">{client ? fmtMoney(client.credit, prefix) : "—"}</p>
              <p className="mt-2 text-xs text-ink-dim">Credit is applied automatically when a new invoice is created.</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-5 text-sm">
              <p className="font-medium text-heading">Useful links</p>
              <ul className="mt-3 space-y-2">
                <li><Link href="/account/invoices" className="text-blue-400 hover:text-heading">Invoices</Link></li>
                <li><Link href="/account/transactions" className="text-blue-400 hover:text-heading">Transactions</Link></li>
                <li><Link href="/account/orders" className="text-blue-400 hover:text-heading">Orders</Link></li>
              </ul>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
