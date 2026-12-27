import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { attempt, departments, listTickets, supportStatuses } from "@/lib/admin-whmcs";
import { PageHead, field } from "../../ui";
import { ClientLink, Empty, ErrorNotice, FilterTabs, Flash, Pager, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, intParam, one, pageNo, type SP } from "../../whmcs-ui";

export const dynamic = "force-dynamic";

const FALLBACK_STATUSES = ["Open", "Answered", "Customer-Reply", "In Progress", "On Hold", "Closed"];

export default async function TicketsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = one(sp.status);
  const clientId = intParam(sp.clientid);
  const deptId = intParam(sp.deptid);
  const subject = one(sp.subject).trim();
  const page = pageNo(sp.page);

  const [res, deptRes, statusRes] = await Promise.all([
    attempt(() => listTickets({ status: status || undefined, clientId, deptId, subject: subject || undefined, page })),
    attempt(() => departments()),
    attempt(() => supportStatuses()),
  ]);
  const d = res.data;
  const depts = deptRes.data ?? [];
  const deptName = (id: number) => depts.find((x) => x.id === id)?.name ?? (id ? `Dept ${id}` : "—");
  const statusNames = statusRes.data?.length ? statusRes.data.map((x) => x.title) : FALLBACK_STATUSES;

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead title="Tickets" sub="Every support ticket in WHMCS. Open one to read the thread, reply to the client, add staff notes or change status.">
        <Link href="/admin/tickets/new" className="btn btn-primary !px-4 !py-2 text-sm">Open ticket</Link>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <FilterTabs
        base="/admin/tickets"
        param="status"
        current={status}
        extra={{ clientid: clientId ? String(clientId) : undefined, deptid: deptId ? String(deptId) : undefined, subject: subject || undefined }}
        items={[
          { label: "All", value: "" },
          { label: "Active", value: "All Active Tickets" },
          { label: "Awaiting reply", value: "Awaiting Reply" },
          ...statusNames.map((title) => ({ label: title, value: title })),
        ]}
      />

      <form action="/admin/tickets" className="flex flex-wrap items-center gap-2">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <input name="subject" defaultValue={subject} placeholder="Subject contains…" className={`${field} sm:w-60`} aria-label="Subject" />
        <input name="clientid" defaultValue={clientId ? String(clientId) : ""} placeholder="Client #" inputMode="numeric" className={`${field} w-28`} aria-label="Client ID" />
        <select name="deptid" defaultValue={deptId ? String(deptId) : ""} className={`${field} sm:w-48`} aria-label="Department">
          <option value="">All departments</option>
          {depts.map((dp) => <option key={dp.id} value={dp.id}>{dp.name}</option>)}
        </select>
        <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Filter</button>
        {subject || clientId || deptId ? <Link href="/admin/tickets" className="text-xs text-ink-dim hover:text-heading">Clear filters</Link> : null}
      </form>

      {res.error ? <ErrorNotice error={res.error} /> : null}

      {d ? (
        <>
          <div className={TABLE_WRAP}>
            <table className={`${TABLE} min-w-[920px]`}>
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Ticket</th>
                  <th className={TH}>Subject</th>
                  <th className={TH}>Client</th>
                  <th className={TH}>Department</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Priority</th>
                  <th className={TH}>Last reply</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.length === 0 ? <Empty colSpan={7}>No tickets matched.</Empty> : null}
                {d.rows.map((t) => (
                  <tr key={t.id} className={TR}>
                    <td className={`${TD} font-mono text-xs`}>
                      <Link href={`/admin/tickets/${t.id}`} className="font-semibold text-accent hover:underline">#{t.tid || t.id}</Link>
                    </td>
                    <td className={`${TD} max-w-[280px]`}>
                      <Link href={`/admin/tickets/${t.id}`} className="font-medium text-heading hover:text-accent">{t.subject}</Link>
                    </td>
                    <td className={TD}>
                      {t.userid ? <ClientLink id={t.userid} name={t.name} /> : <span className="text-ink-dim">{t.name || "Guest"} <span className="block text-xs">{t.email}</span></span>}
                    </td>
                    <td className={`${TD} text-xs text-ink-dim`}>{deptName(t.deptid)}</td>
                    <td className={TD}><StatusPill status={t.status} /></td>
                    <td className={`${TD} text-xs text-ink-dim`}>{t.priority || "—"}</td>
                    <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{t.lastreply || t.date || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            base="/admin/tickets"
            page={d.page}
            perPage={d.perPage}
            total={d.total}
            params={{ status: status || undefined, clientid: clientId ? String(clientId) : undefined, deptid: deptId ? String(deptId) : undefined, subject: subject || undefined }}
          />
        </>
      ) : null}
    </div>
  );
}
