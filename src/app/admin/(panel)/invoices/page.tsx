import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { attempt, listInvoices } from "@/lib/admin-whmcs";
import { PageHead, field } from "../../ui";
import { ClientLink, Empty, ErrorNotice, FilterTabs, Flash, Pager, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, intParam, one, pageNo, type SP } from "../../whmcs-ui";

export const dynamic = "force-dynamic";

const STATUSES = ["", "Unpaid", "Paid", "Draft", "Cancelled", "Refunded", "Overdue"];

export default async function InvoicesAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = one(sp.status);
  const userId = intParam(sp.userid);
  const page = pageNo(sp.page);
  const res = await attempt(() => listInvoices({ status: status || undefined, userId, page }));
  const d = res.data;

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead title="Invoices" sub="Every WHMCS invoice. Open one to record a payment, apply credit, edit line items or change its status.">
        <Link href="/admin/invoices/new" className="btn btn-primary !px-4 !py-2 text-sm">New invoice</Link>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <FilterTabs
        base="/admin/invoices"
        param="status"
        current={status}
        extra={{ userid: userId ? String(userId) : undefined }}
        items={STATUSES.map((v) => ({ label: v || "All", value: v }))}
      />

      <form action="/admin/invoices" className="flex flex-wrap items-center gap-2">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <input name="userid" defaultValue={userId ? String(userId) : ""} placeholder="Client #" inputMode="numeric" className={`${field} w-36`} aria-label="Client ID" />
        <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Filter</button>
        {status || userId ? <Link href="/admin/invoices" className="text-xs text-ink-dim hover:text-heading">Clear filters</Link> : null}
      </form>

      {res.error ? <ErrorNotice error={res.error} /> : null}

      {d ? (
        <>
          <div className={TABLE_WRAP}>
            <table className={`${TABLE} min-w-[820px]`}>
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Invoice</th>
                  <th className={TH}>Client</th>
                  <th className={TH}>Date</th>
                  <th className={TH}>Due</th>
                  <th className={TH}>Total</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Method</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 ? <Empty colSpan={7}>No invoices matched.</Empty> : null}
                {d.rows.map((i) => (
                  <tr key={i.id} className={TR}>
                    <td className={`${TD} font-mono text-xs`}>
                      <Link href={`/admin/invoices/${i.id}`} className="font-semibold text-accent hover:underline">#{i.invoicenum || i.id}</Link>
                    </td>
                    <td className={TD}><ClientLink id={i.userid} name={i.clientName} /></td>
                    <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{i.date || "—"}</td>
                    <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{i.duedate || "—"}</td>
                    <td className={`${TD} font-mono whitespace-nowrap`}>{i.currencyPrefix}{i.total.toFixed(2)}</td>
                    <td className={TD}><StatusPill status={i.status} /></td>
                    <td className={`${TD} text-xs text-ink-dim`}>{i.paymentMethod || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            base="/admin/invoices"
            page={d.page}
            perPage={d.perPage}
            total={d.total}
            params={{ status: status || undefined, userid: userId ? String(userId) : undefined }}
          />
        </>
      ) : null}
    </div>
  );
}
