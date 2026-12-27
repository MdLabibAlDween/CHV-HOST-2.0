import Link from "next/link";
import { backend, BackendError, type CustomerOrder } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { Empty, fmtDate, fmtMoney, PageTitle, StatusBadge } from "@/components/PortalUi";

export const metadata = { title: "Orders", robots: { index: false } };

export default async function OrdersPage() {
  const c = await requireCustomer("/account/orders");
  let orders: CustomerOrder[] = [];
  let problem = "";
  try {
    orders = await backend().orders(c.clientId);
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    problem = e.userMessage;
  }
  return (
    <div className="space-y-6">
      <PageTitle title="Orders" />
      <p className="-mt-4 text-sm text-ink-dim">Everything you have ordered from us, newest first.</p>
      {problem ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-ink-dim">{problem}</p>
      ) : orders.length === 0 ? (
        <Empty text="You have not placed any orders yet.">
          <Link href="/pricing" className="btn btn-primary !py-2 text-sm">Browse plans</Link>
        </Empty>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <article key={o.id} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-heading">
                    Order #{o.id}
                    {o.ordernum ? <span className="ml-2 text-xs font-normal text-ink-dim">#{o.ordernum}</span> : null}
                  </h2>
                  <p className="mt-1 text-xs text-ink-dim">
                    {fmtDate(o.date)}
                    {o.paymentMethodName ? ` · ${o.paymentMethodName}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-heading">
                    {fmtMoney(o.total, o.currencyPrefix)}
                    {o.currencySuffix ? ` ${o.currencySuffix}` : ""}
                  </span>
                  <StatusBadge status={o.status} />
                </div>
              </div>
              {o.items.length ? (
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {o.items.map((it, i) => (
                    <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <span className="min-w-0">
                        <span className="font-medium text-heading">{it.product || it.domain || (it.type === "domain" ? "Domain" : "Item")}</span>
                        {it.domain && it.product ? <span className="ml-2 text-ink-dim">{it.domain}</span> : null}
                        {it.billingCycle ? <span className="ml-2 text-xs text-ink-dim">{it.billingCycle}</span> : null}
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="font-mono text-xs text-ink-dim">{fmtMoney(it.amount, o.currencyPrefix)}</span>
                        {it.status ? <StatusBadge status={it.status} /> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                {o.invoiceId ? (
                  <Link href={`/account/invoices/${o.invoiceId}`} className="btn btn-ghost !py-1.5 text-xs">
                    View invoice #{o.invoiceId}
                  </Link>
                ) : null}
                {o.items.some((it) => it.type === "product" && it.relid > 0) ? (
                  <Link href="/account/services" className="btn btn-ghost !py-1.5 text-xs">
                    View services
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
