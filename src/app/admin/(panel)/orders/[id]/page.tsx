import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { attempt, getOrder } from "@/lib/admin-whmcs";
import { Card, Notice, PageHead, field } from "../../../ui";
import { BackLink, ClientLink, Detail, Empty, ErrorNotice, Flash, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, one, type SP } from "../../../whmcs-ui";
import { ConfirmSubmit } from "../../../ConfirmSubmit";
import { acceptOrderAction, cancelOrderAction, deleteOrderAction, fraudOrderAction, pendingOrderAction } from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requireAdmin();
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const back = `/admin/orders/${id}`;
  const res = await attempt(() => getOrder(id));
  if (res.error) {
    return (
      <div className="max-w-4xl space-y-6">
        <BackLink href="/admin/orders">Orders</BackLink>
        <PageHead title={`Order #${id}`} />
        <Flash ok={one(sp.ok)} err={one(sp.err)} />
        <ErrorNotice error={res.error} />
      </div>
    );
  }
  const o = res.data;
  if (!o) notFound();
  const isPending = o.status === "Pending";

  return (
    <div className="max-w-5xl space-y-6">
      <BackLink href="/admin/orders">Orders</BackLink>
      <PageHead title={`Order #${o.id}`} sub={o.ordernum ? `Order number ${o.ordernum}` : undefined}>
        <StatusPill status={o.status} />
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card title="Order details">
            <dl className="divide-y divide-white/5">
              <Detail label="Client"><ClientLink id={o.userid} name={o.clientName} /></Detail>
              <Detail label="Date">{o.date || "—"}</Detail>
              <Detail label="Status"><StatusPill status={o.status} /></Detail>
              <Detail label="Payment status">{o.paymentStatus || "—"}</Detail>
              <Detail label="Payment method">{o.paymentMethodName || o.paymentMethod || "—"}</Detail>
              <Detail label="Total"><span className="font-mono">{o.currencyPrefix}{o.amount.toFixed(2)} {o.currencySuffix}</span></Detail>
              <Detail label="Invoice">
                {o.invoiceId ? <Link href={`/admin/invoices/${o.invoiceId}`} className="font-mono text-accent hover:underline">#{o.invoiceId}</Link> : "No invoice"}
              </Detail>
              <Detail label="Promo code">{o.promocode || "—"}</Detail>
              <Detail label="IP address">{o.ipaddress || "—"}</Detail>
              <Detail label="Notes">{o.notes || "—"}</Detail>
            </dl>
          </Card>

          <Card title="Line items">
            <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
              <table className={`${TABLE} min-w-[620px]`}>
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>Type</th>
                    <th className={TH}>Product / domain</th>
                    <th className={TH}>Cycle</th>
                    <th className={TH}>Amount</th>
                    <th className={TH}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {o.lineItems.length === 0 ? <Empty colSpan={5}>No line items returned by WHMCS.</Empty> : null}
                  {o.lineItems.map((li, i) => (
                    <tr key={i} className={TR}>
                      <td className={`${TD} text-xs text-ink-dim`}>{li.type}{li.producttype ? ` · ${li.producttype}` : ""}</td>
                      <td className={TD}>
                        {li.type === "product" && li.relid > 0 ? (
                          <Link href={`/admin/services/${li.relid}`} className="font-medium text-accent hover:underline">{li.product || `Service #${li.relid}`}</Link>
                        ) : li.type === "domain" && li.relid > 0 ? (
                          <Link href={`/admin/domains/${li.relid}`} className="font-medium text-accent hover:underline">{li.domain || `Domain #${li.relid}`}</Link>
                        ) : (
                          <span className="font-medium text-ink">{li.product || li.domain || "—"}</span>
                        )}
                        {li.domain && li.product ? <span className="block text-xs text-ink-dim">{li.domain}</span> : null}
                      </td>
                      <td className={`${TD} text-xs text-ink-dim`}>{li.billingcycle || "—"}</td>
                      <td className={`${TD} font-mono`}>{o.currencyPrefix}{li.amount.toFixed(2)}</td>
                      <td className={TD}>{li.status ? <StatusPill status={li.status} /> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          {isPending ? (
            <Card title="Accept this order" sub="Runs the product modules and registrar actions as configured.">
              <form action={acceptOrderAction} className="space-y-4">
                <input type="hidden" name="orderid" value={id} />
                <input type="hidden" name="back" value={back} />
                <div className="space-y-2 text-sm text-ink">
                  <label className="flex items-center gap-2"><input type="checkbox" name="sendemail" defaultChecked className="h-4 w-4 accent-[var(--brand-primary)]" /> Send welcome / order emails</label>
                  <label className="flex items-center gap-2"><input type="checkbox" name="autosetup" defaultChecked className="h-4 w-4 accent-[var(--brand-primary)]" /> Run module setup (create the service)</label>
                  <label className="flex items-center gap-2"><input type="checkbox" name="sendregistrar" defaultChecked className="h-4 w-4 accent-[var(--brand-primary)]" /> Send domain registration to registrar</label>
                </div>
                <details className="rounded-xl border border-white/10 bg-page/40 p-3">
                  <summary className="cursor-pointer text-xs font-semibold text-ink-dim">Optional overrides</summary>
                  <div className="mt-3 space-y-2">
                    <input name="serverid" placeholder="Server ID (optional)" inputMode="numeric" className={field} />
                    <input name="serviceusername" placeholder="Service username (optional)" className={field} />
                    <input name="servicepassword" placeholder="Service password (optional)" className={field} />
                  </div>
                </details>
                <ConfirmSubmit
                  label="Accept order"
                  message={`Accept order #${id}? This may set up services and register domains.`}
                  className="btn btn-primary !px-5 !py-2.5 text-sm"
                />
              </form>
            </Card>
          ) : null}

          {isPending ? (
            <Card title="Other order actions">
              <div className="space-y-4">
                <form action={cancelOrderAction} className="space-y-2">
                  <input type="hidden" name="orderid" value={id} />
                  <input type="hidden" name="back" value={back} />
                  <label className="flex items-center gap-2 text-xs text-ink"><input type="checkbox" name="cancelsub" className="h-4 w-4 accent-[var(--brand-primary)]" /> Also cancel any PayPal subscription</label>
                  <label className="flex items-center gap-2 text-xs text-ink"><input type="checkbox" name="noemail" className="h-4 w-4 accent-[var(--brand-primary)]" /> Do not email the client</label>
                  <ConfirmSubmit label="Cancel order" message={`Cancel order #${id}?`} />
                </form>
                <form action={fraudOrderAction}>
                  <input type="hidden" name="orderid" value={id} />
                  <input type="hidden" name="back" value={back} />
                  <ConfirmSubmit label="Mark as fraud" message={`Mark order #${id} as fraud?`} />
                </form>
              </div>
            </Card>
          ) : null}

          {!isPending && o.status !== "Cancelled" && o.status !== "Fraud" ? (
            <Card title="Change status">
              <form action={pendingOrderAction}>
                <input type="hidden" name="orderid" value={id} />
                <input type="hidden" name="back" value={back} />
                <ConfirmSubmit label="Set back to Pending" message={`Set order #${id} back to Pending?`} />
              </form>
            </Card>
          ) : null}

          {o.status === "Cancelled" || o.status === "Fraud" ? (
            <Card title="Delete order" sub="WHMCS only allows deleting Cancelled or Fraud orders.">
              <form action={deleteOrderAction}>
                <input type="hidden" name="orderid" value={id} />
                <input type="hidden" name="back" value={back} />
                <ConfirmSubmit
                  label="Delete order permanently"
                  message={`Permanently delete order #${id} from WHMCS? This cannot be undone.`}
                  className="rounded-lg border border-bad/40 px-3 py-1.5 text-xs font-semibold text-bad transition hover:bg-bad/10"
                />
              </form>
            </Card>
          ) : null}

          {o.status === "Active" ? <Notice tone="good">This order is already active.</Notice> : null}
        </div>
      </div>
    </div>
  );
}
