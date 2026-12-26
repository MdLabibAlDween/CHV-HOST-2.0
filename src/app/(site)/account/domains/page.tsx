import Link from "next/link";
import { backend } from "@/lib/backend";
import type { Domain } from "@/lib/backend/types";
import { requireCustomer } from "@/lib/session";
import { Empty, fmtDate, PageTitle, StatusBadge } from "@/components/PortalUi";

export default async function DomainsPage() {
  const c = await requireCustomer("/account/domains");
  // active first, then the ones expiring soonest
  const rank = (d: Domain) => (d.status === "Active" ? 0 : /^pending/i.test(d.status) ? 1 : 2);
  const domains = (await backend().domains(c.clientId)).sort((x, y) => rank(x) - rank(y) || x.expiryDate.localeCompare(y.expiryDate));
  return (
    <div>
      <PageTitle title="Domains">
        <Link href="/domains" className="btn btn-primary !py-2 text-sm">Register a domain</Link>
      </PageTitle>
      {domains.length === 0 ? (
        <Empty text="No domains on this account yet.">
          <Link href="/domains" className="btn btn-primary !py-2 text-sm">Search for a domain</Link>
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-xs text-ink-dim uppercase">
              <tr><th className="p-4">Domain</th><th className="p-4">Status</th><th className="p-4">Expires</th><th className="p-4">Next due</th><th className="p-4">Auto-renew</th><th className="p-4"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {domains.map((d) => (
                <tr key={d.id} className="border-b border-line last:border-0">
                  <td className="p-4 font-semibold text-heading">
                    <Link href={`/account/domains/${d.id}`} className="hover:text-accent">{d.domain}</Link>
                  </td>
                  <td className="p-4"><StatusBadge status={d.status} /></td>
                  <td className="p-4 text-ink">{fmtDate(d.expiryDate)}</td>
                  <td className="p-4 text-ink">{fmtDate(d.nextDueDate)}</td>
                  <td className="p-4"><span className={d.autoRenew ? "text-good" : "text-warn"}>{d.autoRenew ? "On" : "Off"}</span></td>
                  <td className="p-4 text-right">
                    <Link href={`/account/domains/${d.id}`} className="btn btn-ghost border border-line !py-1.5 text-xs">Manage</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
