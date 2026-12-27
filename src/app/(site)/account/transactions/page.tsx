import Link from "next/link";
import { backend, BackendError, type CustomerTransaction } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { Empty, fmtDate, fmtMoney, PageTitle } from "@/components/PortalUi";

export const metadata = { title: "Transactions", robots: { index: false } };

export default async function TransactionsPage() {
  const c = await requireCustomer("/account/transactions");
  let transactions: CustomerTransaction[] = [];
  let problem = "";
  let prefix = "";
  let methodNames = new Map<string, string>();
  try {
    const [tx, methods, client] = await Promise.all([
      backend().transactions(c.clientId),
      backend().paymentMethods().catch(() => []),
      backend().getClient(c.clientId).catch(() => null),
    ]);
    transactions = tx;
    methodNames = new Map(methods.map((m) => [m.module, m.name]));
    if (client) prefix = client.currencyPrefix || (client.currencyCode === "BDT" ? "৳" : `${client.currencyCode} `);
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    problem = e.userMessage;
  }
  return (
    <div className="space-y-6">
      <PageTitle title="Transactions" />
      <p className="-mt-4 text-sm text-ink-dim">Payments received on your account, newest first.</p>
      {problem ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-ink-dim">{problem}</p>
      ) : transactions.length === 0 ? (
        <Empty text="No transactions yet." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-xs text-ink-dim uppercase">
              <tr>
                <th className="p-4">Date</th>
                <th className="p-4">Description</th>
                <th className="p-4">Method</th>
                <th className="p-4">Transaction ID</th>
                <th className="p-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t.id} className="border-b border-line last:border-0">
                  <td className="p-4 text-xs whitespace-nowrap text-ink-dim">{fmtDate(t.date)}</td>
                  <td className="p-4 text-ink">
                    {t.description || "Payment"}
                    {t.invoiceId ? (
                      <>
                        {" · "}
                        <Link href={`/account/invoices/${t.invoiceId}`} className="font-mono text-xs text-blue-400 hover:text-heading">
                          Invoice #{t.invoiceId}
                        </Link>
                      </>
                    ) : null}
                  </td>
                  <td className="p-4 text-xs text-ink-dim">{methodNames.get(t.gateway) ?? (t.gateway || "—")}</td>
                  <td className="p-4 font-mono text-xs break-all text-ink-dim">{t.transid || "—"}</td>
                  <td className="p-4 text-right font-mono whitespace-nowrap">
                    {t.amountIn > 0 ? <span className="text-good">+{fmtMoney(t.amountIn, prefix)}</span> : null}
                    {t.amountOut > 0 ? <span className="ml-2 text-bad">−{fmtMoney(t.amountOut, prefix)}</span> : null}
                    {t.amountIn <= 0 && t.amountOut <= 0 ? <span className="text-ink-dim">{fmtMoney(0, prefix)}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
