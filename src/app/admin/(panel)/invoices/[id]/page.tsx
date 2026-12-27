import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import {
  adminCurrencies,
  adminPaymentMethods,
  attempt,
  dhakaNow,
  getClientDetails,
  getCredits,
  getInvoice,
  getTransactions,
} from "@/lib/admin-whmcs";
import { Card, Notice, PageHead, field } from "../../../ui";
import { BackLink, ClientLink, Detail, Empty, ErrorNotice, Flash, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, one, type SP } from "../../../whmcs-ui";
import { ConfirmSubmit } from "../../../ConfirmSubmit";
import { EditInvoiceItems } from "../../../forms/InvoiceItemsEditor";
import { addInvoicePaymentAction, applyCreditAction, publishInvoiceAction, updateInvoiceAction } from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

const STATUS_OPTIONS = ["Draft", "Unpaid", "Paid", "Cancelled", "Refunded"];

export default async function InvoiceDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requireAdmin();
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const back = `/admin/invoices/${id}`;

  const [invRes, txRes, pmRes, curRes] = await Promise.all([
    attempt(() => getInvoice(id)),
    attempt(() => getTransactions({ invoiceId: id })),
    attempt(() => adminPaymentMethods()),
    attempt(() => adminCurrencies()),
  ]);
  if (invRes.error) {
    return (
      <div className="max-w-4xl space-y-6">
        <BackLink href="/admin/invoices">Invoices</BackLink>
        <PageHead title={`Invoice #${id}`} />
        <Flash ok={one(sp.ok)} err={one(sp.err)} />
        <ErrorNotice error={invRes.error} />
      </div>
    );
  }
  const inv = invRes.data;
  if (!inv) notFound();

  const [clientRes, credRes] = await Promise.all([
    attempt(() => getClientDetails(inv.userid)),
    attempt(() => getCredits(inv.userid)),
  ]);
  const client = clientRes.data;
  const txs = txRes.data ?? [];
  const credits = credRes.data ?? [];
  const methods = pmRes.data ?? [];
  const currencies = curRes.data ?? [];
  const prefix = currencies.find((x) => x.code === client?.currencyCode)?.prefix ?? "";
  const money = (n: number) => `${prefix}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const defaultGateway = methods.find((m) => m.module === (inv.paymentMethod || "zinipay"))?.module ?? methods[0]?.module ?? inv.paymentMethod ?? "";
  const creditAvailable = Math.max(0, client?.credit ?? 0);
  const canApplyCredit = creditAvailable > 0 && inv.balance > 0;
  const defaultCredit = canApplyCredit ? Math.min(creditAvailable, inv.balance) : 0;

  return (
    <div className="max-w-6xl space-y-6">
      <BackLink href="/admin/invoices">Invoices</BackLink>
      <PageHead title={`Invoice #${inv.invoicenum || inv.id}`} sub={`Invoice ID ${inv.id}`}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={inv.status} />
          {inv.status === "Draft" ? (
            <form action={publishInvoiceAction}>
              <input type="hidden" name="invoiceid" value={id} />
              <input type="hidden" name="back" value={back} />
              <ConfirmSubmit
                label="Publish & email"
                message={`Publish invoice #${id} and email it to the client?`}
                className="btn btn-primary !px-4 !py-2 text-sm"
              />
            </form>
          ) : null}
        </div>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card title="Invoice summary">
            {clientRes.error ? <div className="mb-4"><ErrorNotice error={clientRes.error} /></div> : null}
            <dl className="divide-y divide-white/5">
              <Detail label="Client">
                <ClientLink id={inv.userid} name={client?.fullname} />
                {client ? <span className="block text-xs text-ink-dim">{client.email}</span> : null}
              </Detail>
              <Detail label="Status"><StatusPill status={inv.status} /></Detail>
              <Detail label="Invoice date">{inv.date || "—"}</Detail>
              <Detail label="Due date">{inv.duedate || "—"}</Detail>
              <Detail label="Paid date">{inv.datepaid || "—"}</Detail>
              <Detail label="Payment method">{methods.find((m) => m.module === inv.paymentMethod)?.name ?? (inv.paymentMethod || "—")}</Detail>
              <Detail label="Subtotal"><span className="font-mono">{money(inv.subtotal)}</span></Detail>
              <Detail label="Credit applied"><span className="font-mono">{money(inv.credit)}</span></Detail>
              <Detail label="Tax"><span className="font-mono">{money(inv.tax)}</span></Detail>
              <Detail label="Total"><span className="font-mono font-semibold text-heading">{money(inv.total)}</span></Detail>
              <Detail label="Balance due"><span className={`font-mono font-semibold ${inv.balance > 0 ? "text-warn" : "text-good"}`}>{money(inv.balance)}</span></Detail>
              <Detail label="Notes">{inv.notes || "—"}</Detail>
            </dl>
          </Card>

          <Card title="Line items">
            <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
              <table className={`${TABLE} min-w-[520px]`}>
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>ID</th>
                    <th className={TH}>Description</th>
                    <th className={TH}>Amount</th>
                    <th className={TH}>Taxed</th>
                  </tr>
                </thead>
                <tbody>
                  {inv.items.length === 0 ? <Empty colSpan={4}>No line items.</Empty> : null}
                  {inv.items.map((it) => (
                    <tr key={it.id} className={TR}>
                      <td className={`${TD} font-mono text-xs text-ink-dim`}>{it.id}</td>
                      <td className={TD}>{it.description}</td>
                      <td className={`${TD} font-mono whitespace-nowrap`}>{money(it.amount)}</td>
                      <td className={`${TD} text-xs text-ink-dim`}>{it.taxed ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Transactions" sub="Payments recorded in WHMCS for this invoice.">
            {txRes.error ? <ErrorNotice error={txRes.error} /> : (
              <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
                <table className={`${TABLE} min-w-[560px]`}>
                  <thead className={THEAD}>
                    <tr>
                      <th className={TH}>Date</th>
                      <th className={TH}>Transaction ID</th>
                      <th className={TH}>Gateway</th>
                      <th className={TH}>Amount in</th>
                      <th className={TH}>Fees</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txs.length === 0 ? <Empty colSpan={5}>No transactions recorded.</Empty> : null}
                    {txs.map((t) => (
                      <tr key={t.id} className={TR}>
                        <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{t.date}</td>
                        <td className={`${TD} font-mono text-xs break-all`}>{t.transid || "—"}</td>
                        <td className={`${TD} text-xs text-ink-dim`}>{t.gateway}</td>
                        <td className={`${TD} font-mono`}>{money(t.amountIn)}</td>
                        <td className={`${TD} font-mono text-ink-dim`}>{money(t.fees)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <details className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
            <summary className="cursor-pointer font-semibold text-heading">Edit invoice</summary>
            <form action={updateInvoiceAction} className="mt-5 space-y-5">
              <input type="hidden" name="invoiceid" value={id} />
              <input type="hidden" name="back" value={back} />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Status</span>
                  <select name="status" defaultValue={inv.status} className={field}>
                    {[...new Set([inv.status, ...STATUS_OPTIONS])].map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Payment method</span>
                  <select name="paymentmethod" defaultValue={inv.paymentMethod} className={field}>
                    <option value="">— unchanged —</option>
                    {methods.map((m) => <option key={m.module} value={m.module}>{m.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Invoice date</span>
                  <input name="date" type="date" defaultValue={inv.date?.slice(0, 10)} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Due date</span>
                  <input name="duedate" type="date" defaultValue={inv.duedate?.slice(0, 10)} className={field} />
                </label>
              </div>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Notes</span>
                <textarea name="notes" rows={2} defaultValue={inv.notes} className={field} />
              </label>
              <div>
                <p className="mb-2 text-sm font-medium text-ink">Line items</p>
                <EditInvoiceItems items={inv.items.map((it) => ({ id: it.id, description: it.description, amount: it.amount, taxed: it.taxed }))} />
              </div>
              <p className="text-xs text-ink-dim">To mark an invoice Paid, record the payment below so WHMCS also creates the transaction.</p>
              <div className="flex justify-end"><button className="btn btn-primary !px-6 !py-2.5 text-sm">Save invoice</button></div>
            </form>
          </details>
        </div>

        <div className="space-y-6">
          <Card title="Record a payment" sub="Calls WHMCS AddInvoicePayment: marks the invoice paid and records the transaction.">
            {inv.balance <= 0 ? (
              <Notice tone="good">This invoice has no balance due — nothing to record.</Notice>
            ) : (
            <form action={addInvoicePaymentAction} className="space-y-3">
              <input type="hidden" name="invoiceid" value={id} />
              <input type="hidden" name="back" value={back} />
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Amount</span>
                <input name="amount" inputMode="decimal" defaultValue={inv.balance > 0 ? String(inv.balance) : ""} placeholder={inv.balance > 0 ? String(inv.balance) : "Full balance"} className={field} />
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Gateway *</span>
                <select name="gateway" required defaultValue={defaultGateway} className={field}>
                  {!defaultGateway ? <option value="">— choose gateway —</option> : null}
                  {methods.map((m) => <option key={m.module} value={m.module}>{m.name} ({m.module})</option>)}
                  {defaultGateway && !methods.some((m) => m.module === defaultGateway) ? <option value={defaultGateway}>{defaultGateway}</option> : null}
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Transaction ID (optional)</span>
                <input name="transid" placeholder="Generated automatically if left blank" className={field} />
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Payment date (Dhaka)</span>
                <input name="date" defaultValue={dhakaNow()} className={field} />
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Fees (optional)</span>
                <input name="fees" inputMode="decimal" className={field} />
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="sendemail" defaultChecked className="h-4 w-4 accent-[var(--brand-primary)]" />
                Email the payment receipt to the client
              </label>
              <ConfirmSubmit
                label="Record payment"
                message={`Record a payment${inv.balance > 0 ? ` of ${money(inv.balance)}` : ""} on invoice #${inv.id}? WHMCS will mark it paid and may activate the related services.`}
                className="btn btn-primary !px-5 !py-2.5 text-sm"
              />
            </form>
            )}
          </Card>

          <Card title="Client credit" sub={clientRes.error ? undefined : `Credit balance: ${money(creditAvailable)}`}>
            {credRes.error ? <ErrorNotice error={credRes.error} /> : null}
            {canApplyCredit ? (
              <form action={applyCreditAction} className="space-y-3">
                <input type="hidden" name="invoiceid" value={id} />
                <input type="hidden" name="back" value={back} />
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Amount to apply</span>
                  <input name="amount" inputMode="decimal" required defaultValue={String(defaultCredit)} className={field} />
                </label>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" name="noemail" className="h-4 w-4 accent-[var(--brand-primary)]" />
                  Do not email the client if the invoice becomes paid
                </label>
                <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Apply credit to invoice</button>
              </form>
            ) : (
              <Notice tone="warn">{inv.balance <= 0 ? "This invoice has no balance due." : "The client has no credit to apply."}</Notice>
            )}
            {credits.length ? (
              <ul className="mt-4 divide-y divide-white/5 text-sm">
                {credits.slice(0, 6).map((cr) => (
                  <li key={cr.id} className="flex items-start justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block text-ink">{cr.description}</span>
                      <span className="text-xs text-ink-dim">{cr.date}</span>
                    </span>
                    <span className={`font-mono text-xs ${cr.amount < 0 ? "text-bad" : "text-good"}`}>{money(cr.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
