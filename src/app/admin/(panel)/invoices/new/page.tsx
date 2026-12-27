import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { addDays, adminPaymentMethods, attempt, dhakaDate, getClientDetails } from "@/lib/admin-whmcs";
import { Card, Notice, PageHead, field } from "../../../ui";
import { BackLink, Flash, intParam, one, type SP } from "../../../whmcs-ui";
import { NewInvoiceItems } from "../../../forms/InvoiceItemsEditor";
import { createInvoiceAction } from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const userid = intParam(sp.userid);
  const [pmRes, clientRes] = await Promise.all([
    attempt(() => adminPaymentMethods()),
    userid ? attempt(() => getClientDetails(userid)) : Promise.resolve({ data: null, error: "" }),
  ]);
  const methods = pmRes.data ?? [];
  const client = clientRes.data;
  const today = dhakaDate();
  const due = addDays(today, 7);

  return (
    <div className="max-w-4xl space-y-6">
      <BackLink href={userid ? `/admin/clients/${userid}` : "/admin/invoices"}>{userid ? `Client #${userid}` : "Invoices"}</BackLink>
      <PageHead title="New invoice" sub="Creates an invoice in WHMCS for a client. Record payments on the invoice page afterwards." />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      {pmRes.error ? <Notice tone="warn">{pmRes.error}</Notice> : null}
      {client ? <Notice tone="good">Invoice for {client.fullname} ({client.email}) — client #{client.id}. Currency {client.currencyCode}.</Notice> : null}

      <form action={createInvoiceAction} className="space-y-6">
        <input type="hidden" name="back" value={`/admin/invoices/new${userid ? `?userid=${userid}` : ""}`} />

        <Card title="Invoice details">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Client ID *</span>
              <input name="userid" required inputMode="numeric" defaultValue={userid ? String(userid) : ""} className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Invoice date *</span>
              <input name="date" type="date" required defaultValue={today} className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Due date *</span>
              <input name="duedate" type="date" required defaultValue={due} className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Payment method</span>
              <select name="paymentmethod" defaultValue={methods.find((m) => m.module === "zinipay")?.module ?? ""} className={field}>
                <option value="">— default —</option>
                {methods.map((m) => <option key={m.module} value={m.module}>{m.name}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-4">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Notes shown on the invoice (optional)</span>
              <textarea name="notes" rows={2} className={field} />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="sendinvoice" defaultChecked className="h-4 w-4 accent-[var(--brand-primary)]" />
              Email the invoice to the client
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="draft" className="h-4 w-4 accent-[var(--brand-primary)]" />
              Save as draft (not emailed; publish later)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="autoapplycredit" className="h-4 w-4 accent-[var(--brand-primary)]" />
              Apply available credit automatically
            </label>
          </div>
        </Card>

        <Card title="Line items" sub="At least one item with a description and amount.">
          <NewInvoiceItems />
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link href={userid ? `/admin/clients/${userid}` : "/admin/invoices"} className="text-sm text-ink-dim hover:text-heading">Cancel</Link>
          <button className="btn btn-primary !px-6 !py-2.5 text-sm">Create invoice in WHMCS</button>
        </div>
      </form>
    </div>
  );
}
