import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { attempt, listOrders, orderStatuses } from "@/lib/admin-whmcs";
import { PageHead, field } from "../../ui";
import { ClientLink, Empty, ErrorNotice, FilterTabs, Flash, Pager, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, intParam, one, pageNo, type SP } from "../../whmcs-ui";

export const dynamic = "force-dynamic";

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = one(sp.status);
  const userId = intParam(sp.userid);
  const orderId = intParam(sp.id);
  const page = pageNo(sp.page);

  const [res, statusRes] = await Promise.all([
    attempt(() => listOrders({ status: status || undefined, userId, id: orderId, page })),
    attempt(() => orderStatuses()),
  ]);
  const d = res.data;
  const statuses = statusRes.data ?? [];
  const totalAll = statuses.reduce((n, x) => n + x.count, 0);

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead title="Orders" sub="Every WHMCS order. Open an order to accept, cancel, mark as fraud or delete it.">
        <Link href="/admin/orders/new" className="btn btn-primary !px-4 !py-2 text-sm">New order</Link>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <FilterTabs
        base="/admin/orders"
        param="status"
        current={status}
        extra={{ userid: userId ? String(userId) : undefined, id: orderId ? String(orderId) : undefined }}
        items={[
          { label: "All", value: "", count: totalAll || undefined },
          ...statuses.map((st) => ({ label: st.title, value: st.title, count: st.count })),
        ]}
      />

      <form action="/admin/orders" className="flex flex-wrap items-center gap-2">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <input name="id" defaultValue={orderId ? String(orderId) : ""} placeholder="Order #" inputMode="numeric" className={`${field} w-32`} aria-label="Order ID" />
        <input name="userid" defaultValue={userId ? String(userId) : ""} placeholder="Client #" inputMode="numeric" className={`${field} w-32`} aria-label="Client ID" />
        <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Filter</button>
        {status || userId || orderId ? (
          <Link href="/admin/orders" className="text-xs text-ink-dim hover:text-heading">Clear filters</Link>
        ) : null}
      </form>

      {res.error ? <ErrorNotice error={res.error} /> : null}

      {d ? (
        <>
          <div className={TABLE_WRAP}>
            <table className={`${TABLE} min-w-[840px]`}>
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Order</th>
                  <th className={TH}>Date</th>
                  <th className={TH}>Client</th>
                  <th className={TH}>Items</th>
                  <th className={TH}>Total</th>
                  <th className={TH}>Invoice</th>
                  <th className={TH}>Status</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 ? <Empty colSpan={7}>No orders matched.</Empty> : null}
                {d.rows.map((o) => (
                  <tr key={o.id} className={TR}>
                    <td className={`${TD} font-mono text-xs`}>
                      <Link href={`/admin/orders/${o.id}`} className="font-semibold text-accent hover:underline">#{o.id}</Link>
                    </td>
                    <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{o.date || "—"}</td>
                    <td className={TD}><ClientLink id={o.userid} name={o.clientName} /></td>
                    <td className={`${TD} max-w-[260px] text-xs text-ink-dim`}>
                      {o.lineItems.length === 0 ? "—" : (
                        <>
                          <span className="block truncate text-ink">{o.lineItems[0].product || o.lineItems[0].domain || o.lineItems[0].type}</span>
                          {o.lineItems.length > 1 ? <span>+{o.lineItems.length - 1} more</span> : null}
                        </>
                      )}
                    </td>
                    <td className={`${TD} font-mono whitespace-nowrap`}>{o.currencyPrefix}{o.amount.toFixed(2)} {o.currencySuffix}</td>
                    <td className={`${TD} font-mono text-xs`}>
                      {o.invoiceId ? <Link href={`/admin/invoices/${o.invoiceId}`} className="text-accent hover:underline">#{o.invoiceId}</Link> : "—"}
                    </td>
                    <td className={TD}><StatusPill status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            base="/admin/orders"
            page={d.page}
            perPage={d.perPage}
            total={d.total}
            params={{ status: status || undefined, userid: userId ? String(userId) : undefined, id: orderId ? String(orderId) : undefined }}
          />
        </>
      ) : null}
    </div>
  );
}
