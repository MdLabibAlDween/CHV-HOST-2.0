import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { attempt, listDomains } from "@/lib/admin-whmcs";
import { PageHead, field } from "../../ui";
import { ClientLink, Empty, ErrorNotice, Flash, Pager, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, intParam, one, pageNo, type SP } from "../../whmcs-ui";

export const dynamic = "force-dynamic";

export default async function DomainsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const clientId = intParam(sp.clientid);
  const domainId = intParam(sp.domainid);
  const domain = one(sp.domain).trim();
  const page = pageNo(sp.page);
  const res = await attempt(() => listDomains({ clientId, domainId, domain: domain || undefined, page }));
  const d = res.data;

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead title="Domains" sub="Every domain in WHMCS. Open one to manage nameservers, registrar lock, WHOIS contacts, EPP code, ID protection and renewals." />

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <form action="/admin/domains" className="flex flex-wrap items-center gap-2">
        <input name="domainid" defaultValue={domainId ? String(domainId) : ""} placeholder="Domain ID" inputMode="numeric" className={`${field} w-32`} aria-label="Domain ID" />
        <input name="clientid" defaultValue={clientId ? String(clientId) : ""} placeholder="Client #" inputMode="numeric" className={`${field} w-32`} aria-label="Client ID" />
        <input name="domain" defaultValue={domain} placeholder="Domain name" className={`${field} sm:w-64`} aria-label="Domain name" />
        <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Filter</button>
        {clientId || domainId || domain ? <Link href="/admin/domains" className="text-xs text-ink-dim hover:text-heading">Clear filters</Link> : null}
      </form>

      {res.error ? <ErrorNotice error={res.error} /> : null}

      {d ? (
        <>
          <div className={TABLE_WRAP}>
            <table className={`${TABLE} min-w-[880px]`}>
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>ID</th>
                  <th className={TH}>Domain</th>
                  <th className={TH}>Client</th>
                  <th className={TH}>Registrar</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Expires</th>
                  <th className={TH}>Next due</th>
                  <th className={TH}>Renewal</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 ? <Empty colSpan={8}>No domains matched.</Empty> : null}
                {d.rows.map((dm) => (
                  <tr key={dm.id} className={TR}>
                    <td className={`${TD} font-mono text-xs text-ink-dim`}>#{dm.id}</td>
                    <td className={TD}>
                      <Link href={`/admin/domains/${dm.id}`} className="font-medium text-accent hover:underline">{dm.domainname}</Link>
                    </td>
                    <td className={TD}><ClientLink id={dm.userid} /></td>
                    <td className={`${TD} text-xs text-ink-dim`}>{dm.registrar || "—"}</td>
                    <td className={TD}><StatusPill status={dm.status} /></td>
                    <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{dm.expirydate || "—"}</td>
                    <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{dm.nextduedate || "—"}</td>
                    <td className={`${TD} text-xs ${dm.donotrenew ? "text-warn" : "text-ink-dim"}`}>{dm.donotrenew ? "Do not renew" : "Auto-renew"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            base="/admin/domains"
            page={d.page}
            perPage={d.perPage}
            total={d.total}
            params={{ clientid: clientId ? String(clientId) : undefined, domainid: domainId ? String(domainId) : undefined, domain: domain || undefined }}
          />
        </>
      ) : null}
    </div>
  );
}
