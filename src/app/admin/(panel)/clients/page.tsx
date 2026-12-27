import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { attempt, listClients } from "@/lib/admin-whmcs";
import { PageHead, field } from "../../ui";
import { Empty, ErrorNotice, FilterTabs, Flash, Pager, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, one, pageNo, type SP } from "../../whmcs-ui";
import { ConfirmSubmit } from "../../ConfirmSubmit";
import { impersonateClientAction } from "../../whmcs-actions";

export const dynamic = "force-dynamic";

export default async function ClientsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q).trim();
  const status = one(sp.status);
  const page = pageNo(sp.page);
  const res = await attempt(() => listClients({ search: q || undefined, status: status || undefined, page }));
  const d = res.data;

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead title="Clients" sub="Every WHMCS client. Search by name, email or company, open a client to edit details, add credit, create invoices and manage their services.">
        <Link href="/admin/clients/new" className="btn btn-primary !px-4 !py-2 text-sm">
          New client
        </Link>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="flex flex-wrap items-center gap-3">
        <form action="/admin/clients" className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <input name="q" defaultValue={q} placeholder="Search name, email or company…" className={`${field} sm:max-w-sm`} aria-label="Search clients" />
          <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Search</button>
          {q ? (
            <Link href={status ? `/admin/clients?status=${encodeURIComponent(status)}` : "/admin/clients"} className="text-xs text-ink-dim hover:text-heading">
              Clear
            </Link>
          ) : null}
        </form>
        <FilterTabs
          base="/admin/clients"
          param="status"
          current={status}
          extra={{ q: q || undefined }}
          items={[
            { label: "All", value: "" },
            { label: "Active", value: "Active" },
            { label: "Inactive", value: "Inactive" },
            { label: "Closed", value: "Closed" },
          ]}
        />
      </div>

      {res.error ? <ErrorNotice error={res.error} /> : null}

      {d ? (
        <>
          <div className={TABLE_WRAP}>
            <table className={`${TABLE} min-w-[760px]`}>
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>ID</th>
                  <th className={TH}>Name</th>
                  <th className={TH}>Company</th>
                  <th className={TH}>Email</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Group</th>
                  <th className={TH}>Created</th>
                  <th className={TH}>Portal</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 ? <Empty colSpan={8}>No clients matched.</Empty> : null}
                {d.rows.map((c) => (
                  <tr key={c.id} className={TR}>
                    <td className={`${TD} font-mono text-xs text-ink-dim`}>#{c.id}</td>
                    <td className={TD}>
                      <Link href={`/admin/clients/${c.id}`} className="font-medium text-accent hover:underline">
                        {c.fullname || "—"}
                      </Link>
                    </td>
                    <td className={`${TD} text-ink-dim`}>{c.company || "—"}</td>
                    <td className={`${TD} text-ink-dim`}>{c.email}</td>
                    <td className={TD}><StatusPill status={c.status} /></td>
                    <td className={`${TD} font-mono text-xs text-ink-dim`}>{c.groupId || "—"}</td>
                    <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{c.created || "—"}</td>
                    <td className={TD}>
                      <form action={impersonateClientAction}>
                        <input type="hidden" name="clientid" value={c.id} />
                        <input type="hidden" name="back" value="/admin/clients" />
                        <ConfirmSubmit
                          label="Log in"
                          message={`Log in to the customer portal as ${c.fullname || c.email}?`}
                          className="rounded-full border border-white/10 px-3 py-1 text-xs font-semibold text-ink transition hover:border-primary/40 hover:text-heading"
                        />
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager base="/admin/clients" page={d.page} perPage={d.perPage} total={d.total} params={{ q: q || undefined, status: status || undefined }} />
        </>
      ) : null}
    </div>
  );
}
