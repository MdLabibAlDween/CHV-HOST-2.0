import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { attempt, listServices } from "@/lib/admin-whmcs";
import { PageHead, field } from "../../ui";
import { ClientLink, Empty, ErrorNotice, Flash, Pager, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, intParam, one, pageNo, type SP } from "../../whmcs-ui";

export const dynamic = "force-dynamic";

export default async function ServicesAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const clientId = intParam(sp.clientid);
  const serviceId = intParam(sp.serviceid);
  const domain = one(sp.domain).trim();
  const page = pageNo(sp.page);
  const res = await attempt(() => listServices({ clientId, serviceId, domain: domain || undefined, page }));
  const d = res.data;

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead title="Services" sub="Every product/service owned by a client in WHMCS. Open one to edit its details, run module actions (create, suspend, unsuspend, terminate) or upgrade it.">
        <Link href="/admin/orders/new" className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">New order</Link>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <form action="/admin/services" className="flex flex-wrap items-center gap-2">
        <input name="serviceid" defaultValue={serviceId ? String(serviceId) : ""} placeholder="Service #" inputMode="numeric" className={`${field} w-32`} aria-label="Service ID" />
        <input name="clientid" defaultValue={clientId ? String(clientId) : ""} placeholder="Client #" inputMode="numeric" className={`${field} w-32`} aria-label="Client ID" />
        <input name="domain" defaultValue={domain} placeholder="Domain or username fragment" className={`${field} sm:w-64`} aria-label="Domain" />
        <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Filter</button>
        {clientId || serviceId || domain ? <Link href="/admin/services" className="text-xs text-ink-dim hover:text-heading">Clear filters</Link> : null}
      </form>

      {res.error ? <ErrorNotice error={res.error} /> : null}

      {d ? (
        <>
          <div className={TABLE_WRAP}>
            <table className={`${TABLE} min-w-[860px]`}>
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>ID</th>
                  <th className={TH}>Client</th>
                  <th className={TH}>Product</th>
                  <th className={TH}>Domain</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Recurring</th>
                  <th className={TH}>Next due</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 ? <Empty colSpan={7}>No services matched.</Empty> : null}
                {d.rows.map((sv) => (
                  <tr key={sv.id} className={TR}>
                    <td className={`${TD} font-mono text-xs`}>
                      <Link href={`/admin/services/${sv.id}`} className="font-semibold text-accent hover:underline">#{sv.id}</Link>
                    </td>
                    <td className={TD}><ClientLink id={sv.clientid} /></td>
                    <td className={TD}>
                      <Link href={`/admin/services/${sv.id}`} className="font-medium text-heading hover:text-accent">{sv.name}</Link>
                      <span className="block text-xs text-ink-dim">{sv.groupname || `PID ${sv.pid}`}</span>
                    </td>
                    <td className={`${TD} text-xs break-words text-ink-dim`}>{sv.domain || "—"}</td>
                    <td className={TD}><StatusPill status={sv.status} /></td>
                    <td className={`${TD} font-mono text-xs whitespace-nowrap`}>{sv.recurringamount.toFixed(2)} · {sv.billingcycle || "—"}</td>
                    <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{sv.nextduedate || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            base="/admin/services"
            page={d.page}
            perPage={d.perPage}
            total={d.total}
            params={{ clientid: clientId ? String(clientId) : undefined, serviceid: serviceId ? String(serviceId) : undefined, domain: domain || undefined }}
          />
        </>
      ) : null}
    </div>
  );
}
