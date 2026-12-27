import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { attempt, departments, getClientDetails } from "@/lib/admin-whmcs";
import { Card, Notice, PageHead, field } from "../../../ui";
import { BackLink, Flash, intParam, one, type SP } from "../../../whmcs-ui";
import { openTicketAction } from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

export default async function NewTicketPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const clientid = intParam(sp.clientid);
  const deptid = intParam(sp.deptid);
  const [deptRes, clientRes] = await Promise.all([
    attempt(() => departments()),
    clientid ? attempt(() => getClientDetails(clientid)) : Promise.resolve({ data: null, error: "" }),
  ]);
  const depts = deptRes.data ?? [];
  const client = clientRes.data;
  const supportDept = depts.find((d) => /support/i.test(d.name));
  const defaultDept = deptid ?? supportDept?.id ?? depts[0]?.id;

  return (
    <div className="max-w-3xl space-y-6">
      <BackLink href={clientid ? `/admin/clients/${clientid}` : "/admin/tickets"}>{clientid ? `Client #${clientid}` : "Tickets"}</BackLink>
      <PageHead title="Open ticket" sub="Creates a ticket in WHMCS. Choose a client ID, or leave it empty and enter a name and email for a guest ticket." />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      {deptRes.error ? <Notice tone="warn">{deptRes.error}</Notice> : null}
      {client ? <Notice tone="good">Ticket for {client.fullname} ({client.email}) — client #{client.id}.</Notice> : null}

      <form action={openTicketAction} className="space-y-6">
        <input type="hidden" name="back" value={`/admin/tickets/new${clientid ? `?clientid=${clientid}` : ""}`} />
        <Card title="Ticket">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Client ID (optional)</span>
              <input name="clientid" inputMode="numeric" defaultValue={clientid ? String(clientid) : ""} className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Department *</span>
              <select name="deptid" required defaultValue={defaultDept ? String(defaultDept) : ""} className={field}>
                {depts.length === 0 ? <option value="">— no departments loaded —</option> : null}
                {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Priority</span>
              <select name="priority" defaultValue="Medium" className={field}>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1.5 block font-medium text-ink">Subject *</span>
              <input name="subject" required className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Guest name (only without client ID)</span>
              <input name="name" className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Guest email (only without client ID)</span>
              <input name="email" type="email" className={field} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1.5 block font-medium text-ink">Message *</span>
              <textarea name="message" required rows={7} className={field} />
            </label>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="noemail" className="h-4 w-4 accent-[var(--brand-primary)]" />
            Do not send the ticket confirmation email
          </label>
        </Card>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link href="/admin/tickets" className="text-sm text-ink-dim hover:text-heading">Cancel</Link>
          <button className="btn btn-primary !px-6 !py-2.5 text-sm">Open ticket in WHMCS</button>
        </div>
      </form>
    </div>
  );
}
