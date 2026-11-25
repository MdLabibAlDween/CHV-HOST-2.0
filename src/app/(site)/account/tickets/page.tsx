import Link from "next/link";
import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, PageTitle, StatusBadge } from "@/components/PortalUi";
import { TicketForm } from "@/components/TicketForm";

export default async function TicketsPage({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  const c = await requireCustomer("/account/tickets");
  const b = backend();
  const [tickets, departments, { subject }] = await Promise.all([b.tickets(c.clientId), b.departments(), searchParams]);
  return (
    <div>
      <PageTitle title="Support" />
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <section className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="mb-4 font-semibold text-heading">Open a ticket</h2>
          <TicketForm departments={departments} defaultSubject={(subject ?? "").slice(0, 200)} />
        </section>
        <section>
          <h2 className="mb-4 font-semibold text-heading">Your tickets</h2>
          {tickets.length === 0 ? (
            <p className="text-sm text-ink-dim">No tickets yet.</p>
          ) : (
            <ul className="space-y-2">
              {tickets.map((t) => (
                <li key={t.id}>
                  <Link href={"/account/tickets/" + t.id} className="block rounded-xl border border-line bg-surface px-4 py-3 transition hover:border-primary/50">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-heading">{t.subject}</p>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-dim">#{t.tid} · {t.department} · last update {fmtDate(t.lastReply)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
