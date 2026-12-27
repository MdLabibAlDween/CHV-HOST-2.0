import Link from "next/link";
import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { Empty, fmtDate, fmtMoney, PageTitle, StatusBadge } from "@/components/PortalUi";

export default async function InvoicesPage() {
  const c = await requireCustomer("/account/invoices");
  const invoices = await backend().invoices(c.clientId);
  return (
    <div>
      <PageTitle title="Invoices">
        <Link href="/account/add-funds" className="btn btn-ghost !py-2 text-sm">Add funds</Link>
      </PageTitle>
      {invoices.length === 0 ? (
        <Empty text="No invoices yet." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-line text-xs text-ink-dim uppercase">
              <tr><th className="p-4">Invoice</th><th className="p-4">Date</th><th className="p-4">Due</th><th className="p-4">Total</th><th className="p-4">Status</th><th className="p-4" /></tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id} className="border-b border-line last:border-0">
                  <td className="p-4 font-mono text-heading">
                    <Link href={`/account/invoices/${i.id}`} className="hover:text-blue-400">#{i.id}</Link>
                  </td>
                  <td className="p-4 text-ink">{fmtDate(i.date)}</td>
                  <td className="p-4 text-ink">{fmtDate(i.dueDate)}</td>
                  <td className="p-4 font-mono text-heading">{fmtMoney(i.total, i.currencyPrefix)}</td>
                  <td className="p-4"><StatusBadge status={i.status} /></td>
                  <td className="p-4 text-right">
                    <Link href={`/account/invoices/${i.id}`} className={i.status === "Unpaid" ? "btn btn-primary !px-4 !py-1.5 text-xs" : "text-blue-400 hover:text-heading"}>
                      {i.status === "Unpaid" ? "Pay now" : "View"}
                    </Link>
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
