import Link from "next/link";
import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, fmtMoney, PageTitle, StatusBadge } from "@/components/PortalUi";

export default async function AccountHome() {
  const c = await requireCustomer();
  const b = backend();
  const [services, invoices, tickets, domains] = await Promise.all([b.services(c.clientId), b.invoices(c.clientId), b.tickets(c.clientId), b.domains(c.clientId)]);
  const unpaid = invoices.filter((i) => i.status === "Unpaid");
  const openTickets = tickets.filter((t) => !/closed/i.test(t.status));

  const cards = [
    ["Active services", services.filter((s) => s.status === "Active").length, "/account/services"],
    ["Domains", domains.length, "/account/domains"],
    ["Unpaid invoices", unpaid.length, "/account/invoices"],
    ["Open tickets", openTickets.length, "/account/tickets"],
  ] as const;

  return (
    <div>
      <PageTitle title={`Hello, ${c.name.split(" ")[0]}`}>
        <Link href="/pricing" className="btn btn-primary !py-2 text-sm">Order new service</Link>
      </PageTitle>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([label, n, href]) => (
          <Link key={label} href={href} className="rounded-2xl border border-line bg-surface p-5 transition hover:border-blue-400/40">
            <p className="font-mono text-3xl font-bold text-heading">{n}</p>
            <p className="mt-1 text-sm text-ink-dim">{label}</p>
          </Link>
        ))}
      </div>

      {unpaid.length ? (
        <section className="mt-8 rounded-2xl border border-warn/30 bg-warn/5 p-6">
          <h2 className="font-semibold text-heading">Invoices waiting for payment</h2>
          <ul className="mt-4 space-y-2">
            {unpaid.slice(0, 5).map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3 text-sm">
                <span className="text-heading">Invoice #{i.id} · due {fmtDate(i.dueDate)}</span>
                <span className="flex items-center gap-3">
                  <span className="font-mono text-heading">{fmtMoney(i.total, i.currencyPrefix)}</span>
                  <Link href={`/account/invoices/${i.id}`} className="btn btn-primary !px-4 !py-1.5 text-xs">Pay now</Link>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="mb-3 font-semibold text-heading">Your services</h2>
        {services.length ? (
          <ul className="space-y-2">
            {services.slice(0, 6).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                <span>
                  <span className="font-semibold text-heading">{s.name}</span>
                  {s.domain ? <span className="ml-2 text-ink-dim">{s.domain}</span> : null}
                </span>
                <StatusBadge status={s.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-dim">No services yet. <Link href="/pricing" className="text-blue-400">Browse plans</Link></p>
        )}
      </section>
    </div>
  );
}
