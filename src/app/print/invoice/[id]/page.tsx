import Link from "next/link";
import { notFound } from "next/navigation";
import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { getContent } from "@/lib/content";
import { PrintButton } from "@/components/PortalForms";

export const metadata = { title: "Invoice", robots: { index: false } };
export const dynamic = "force-dynamic";

const fmtDate = (d: string) => {
  if (!d || d.startsWith("0000")) return "—";
  const t = Date.parse(d);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }) : d;
};
const money = (n: number, prefix: string) => `${prefix}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Clean, print-friendly invoice (use the browser's Print → Save as PDF). */
export default async function PrintInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const invoiceId = Number(id);
  const c = await requireCustomer(`/print/invoice/${id}`);
  const b = backend();
  const inv = Number.isInteger(invoiceId) ? await b.invoice(c.clientId, invoiceId) : null;
  if (!inv) notFound();
  const [client, content] = await Promise.all([
    b.getClient(c.clientId).catch(() => null),
    getContent().catch(() => null),
  ]);
  const unpaid = inv.status === "Unpaid";
  return (
    <div className="min-h-screen bg-white px-6 py-10 text-slate-900 print:px-0 print:py-0">
      <style>{`@media print { @page { margin: 14mm; } body { background: #fff !important; } }`}</style>
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between gap-3 print:hidden">
          <Link href={`/account/invoices/${inv.id}`} className="text-sm text-slate-600 hover:text-slate-900">← Back to invoice</Link>
          <PrintButton />
        </div>

        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-slate-900 pb-6">
          <div>
            <p className="text-2xl font-extrabold tracking-tight">CHV Host</p>
            <p className="mt-1 text-sm text-slate-600">chvhost.com</p>
            {content ? (
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {content.contact.email}
                {content.contact.phone ? ` · ${content.contact.phone}` : ""}
                {content.contact.address ? <><br />{content.contact.address}</> : null}
              </p>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-3xl font-extrabold tracking-tight">INVOICE</p>
            <p className="mt-1 font-mono text-sm">#{inv.id}</p>
            <p className="mt-2 inline-block rounded-full border border-slate-300 px-3 py-0.5 text-xs font-semibold uppercase">{inv.status}</p>
          </div>
        </header>

        <section className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Billed to</p>
            <p className="mt-1 font-semibold">{client ? `${client.firstname} ${client.lastname}`.trim() : c.name}</p>
            {client ? (
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {client.email}
                {client.address1 ? <><br />{client.address1}</> : null}
                {(client.city || client.state || client.postcode) ? <><br />{[client.city, client.state, client.postcode].filter(Boolean).join(", ")}</> : null}
                {client.country ? <><br />{client.country}</> : null}
              </p>
            ) : null}
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Details</p>
            <dl className="mt-1 space-y-1 text-sm">
              <div className="flex justify-between gap-4 sm:justify-end"><dt className="text-slate-500">Invoice date:</dt><dd>{fmtDate(inv.date)}</dd></div>
              <div className="flex justify-between gap-4 sm:justify-end"><dt className="text-slate-500">Due date:</dt><dd>{fmtDate(inv.dueDate)}</dd></div>
              {inv.datePaid ? <div className="flex justify-between gap-4 sm:justify-end"><dt className="text-slate-500">Paid on:</dt><dd>{fmtDate(inv.datePaid)}</dd></div> : null}
            </dl>
          </div>
        </section>

        <table className="mt-8 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-300 text-left text-xs tracking-wider text-slate-500 uppercase">
              <th className="py-2 pr-3">Description</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((it, i) => (
              <tr key={i} className="border-b border-slate-200">
                <td className="py-3 pr-3">{it.description}</td>
                <td className="py-3 text-right font-mono whitespace-nowrap">{money(it.amount, inv.currencyPrefix)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end">
          <dl className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd className="font-mono">{money(inv.subtotal, inv.currencyPrefix)}</dd></div>
            {inv.tax > 0 ? <div className="flex justify-between"><dt className="text-slate-500">Tax</dt><dd className="font-mono">{money(inv.tax, inv.currencyPrefix)}</dd></div> : null}
            {inv.credit > 0 ? <div className="flex justify-between"><dt className="text-slate-500">Credit applied</dt><dd className="font-mono">-{money(inv.credit, inv.currencyPrefix)}</dd></div> : null}
            <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-base font-bold">
              <dt>{unpaid ? "Balance due" : "Total"}</dt>
              <dd className="font-mono">{money(unpaid ? inv.balance : inv.total, inv.currencyPrefix)}</dd>
            </div>
          </dl>
        </div>

        {inv.notes ? (
          <section className="mt-8 border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Notes</p>
            <p className="mt-1 text-sm whitespace-pre-wrap text-slate-700">{inv.notes}</p>
          </section>
        ) : null}

        <footer className="mt-10 border-t border-slate-200 pt-4 text-xs text-slate-500">
          <p>Thank you for choosing CHV Host. Questions about this invoice? Open a ticket in your account at chvhost.com/account/tickets.</p>
        </footer>
      </div>
    </div>
  );
}
