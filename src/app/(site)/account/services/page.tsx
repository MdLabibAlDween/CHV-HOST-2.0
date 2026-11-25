import Link from "next/link";
import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { Empty, fmtDate, PageTitle, StatusBadge } from "@/components/PortalUi";

export default async function ServicesPage() {
  const c = await requireCustomer("/account/services");
  const services = await backend().services(c.clientId);
  return (
    <div>
      <PageTitle title="Services" />
      {services.length === 0 ? (
        <Empty text="You don't have any services yet.">
          <Link href="/pricing" className="btn btn-primary">Browse plans</Link>
        </Empty>
      ) : (
        <ul className="space-y-3">
          {services.map((s) => (
            <li key={s.id} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-heading">{s.name}</p>
                  <p className="text-sm text-ink-dim">{[s.group, s.domain].filter(Boolean).join(" · ")}</p>
                </div>
                <StatusBadge status={s.status} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div><dt className="text-xs text-ink-dim">Billing</dt><dd className="text-heading">{s.cycle}</dd></div>
                <div><dt className="text-xs text-ink-dim">Next due</dt><dd className="text-heading">{fmtDate(s.nextDueDate)}</dd></div>
                {s.username ? <div><dt className="text-xs text-ink-dim">Username</dt><dd className="font-mono text-heading">{s.username}</dd></div> : null}
                {s.ip ? <div><dt className="text-xs text-ink-dim">IP</dt><dd className="font-mono text-heading">{s.ip}</dd></div> : null}
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/account/services/${s.id}`} className="btn btn-primary !py-1.5 text-xs">
                  {s.vpsid ? "Manage server" : "Manage"}
                </Link>
                <Link href={`/account/tickets?subject=${encodeURIComponent(`Help with ${s.name}${s.domain ? ` (${s.domain})` : ""}`)}`} className="btn btn-ghost !py-1.5 text-xs">
                  Get help
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
