import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { attempt, departments, getClientDetails, getTicket, supportStatuses } from "@/lib/admin-whmcs";
import { Card, PageHead, field } from "../../../ui";
import { BackLink, ClientLink, Detail, ErrorNotice, Flash, StatusPill, one, type SP } from "../../../whmcs-ui";
import { ConfirmSubmit } from "../../../ConfirmSubmit";
import { addTicketNoteAction, deleteTicketAction, replyTicketAction, updateTicketAction } from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

const FALLBACK_STATUSES = ["Open", "Answered", "Customer-Reply", "In Progress", "On Hold", "Closed"];
const PRIORITIES = ["Low", "Medium", "High"];

function Message({ author, date, message, staff }: { author: string; date: string; message: string; staff?: boolean }) {
  return (
    <article className={`rounded-2xl border p-4 ${staff ? "border-primary/25 bg-primary/5" : "border-white/10 bg-page/40"}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-heading">
          {author}
          {staff ? <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-accent">Staff</span> : null}
        </p>
        <time className="text-xs text-ink-dim">{date}</time>
      </header>
      <p className="mt-2.5 text-sm leading-relaxed whitespace-pre-wrap text-ink">{message}</p>
    </article>
  );
}

export default async function TicketDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requireAdmin();
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const back = `/admin/tickets/${id}`;

  const tRes = await attempt(() => getTicket(id));
  if (tRes.error) {
    return (
      <div className="max-w-4xl space-y-6">
        <BackLink href="/admin/tickets">Tickets</BackLink>
        <PageHead title={`Ticket #${id}`} />
        <Flash ok={one(sp.ok)} err={one(sp.err)} />
        <ErrorNotice error={tRes.error} />
      </div>
    );
  }
  const t = tRes.data;
  if (!t) notFound();

  const [deptRes, statusRes, clientRes] = await Promise.all([
    attempt(() => departments()),
    attempt(() => supportStatuses()),
    t.userid ? attempt(() => getClientDetails(t.userid)) : Promise.resolve({ data: null, error: "" }),
  ]);
  const depts = deptRes.data ?? [];
  const deptName = depts.find((d) => d.id === t.deptid)?.name ?? t.deptname ?? (t.deptid ? `Department ${t.deptid}` : "—");
  const statuses = [...new Set([t.status, ...(statusRes.data?.length ? statusRes.data.map((x) => x.title) : FALLBACK_STATUSES)].filter(Boolean))];
  const priorities = [...new Set([t.priority, ...PRIORITIES].filter(Boolean))];
  const client = clientRes.data;

  return (
    <div className="max-w-6xl space-y-6">
      <BackLink href="/admin/tickets">Tickets</BackLink>
      <PageHead title={`#${t.tid || t.id} · ${t.subject}`} sub={`${deptName}${t.date ? ` · opened ${t.date}` : ""}`}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={t.status} />
          {t.priority ? <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-ink-dim">{t.priority}</span> : null}
        </div>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card title="Conversation" sub={`${t.replies.length} message${t.replies.length === 1 ? "" : "s"}`}>
            {t.replies.length === 0 ? <p className="text-sm text-ink-dim">No replies returned by WHMCS.</p> : (
              <div className="space-y-3">
                {t.replies.map((r, i) => (
                  <Message key={`${r.id}-${i}`} author={r.author} date={r.date} message={r.message} staff={r.staff} />
                ))}
              </div>
            )}
          </Card>

          <Card title="Reply to client" sub="Sends an email to the client (unless ticked) and adds your reply as staff.">
            <form action={replyTicketAction} className="space-y-3">
              <input type="hidden" name="ticketid" value={id} />
              <input type="hidden" name="back" value={back} />
              <textarea name="message" required rows={6} placeholder="Write a reply…" className={field} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">After sending, set status to</span>
                  <select name="status" defaultValue="" className={field}>
                    <option value="">— keep current status —</option>
                    {statuses.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </label>
                <label className="flex items-end gap-2 pb-2 text-sm text-ink">
                  <input type="checkbox" name="noemail" className="h-4 w-4 accent-[var(--brand-primary)]" />
                  Do not email the client
                </label>
              </div>
              <div className="flex justify-end">
                <ConfirmSubmit
                  label="Send reply"
                  message="Send this reply to the client?"
                  className="btn btn-primary !px-5 !py-2.5 text-sm"
                />
              </div>
            </form>
          </Card>

          <Card title="Staff notes" sub="Internal only — never shown to the client.">
            <form action={addTicketNoteAction} className="space-y-3">
              <input type="hidden" name="ticketid" value={id} />
              <input type="hidden" name="back" value={back} />
              <textarea name="message" required rows={3} placeholder="Internal note…" className={field} />
              <div className="flex justify-end"><button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Add note</button></div>
            </form>
            {t.notes.length ? (
              <ul className="mt-4 space-y-2">
                {t.notes.map((n, i) => (
                  <li key={`${n.id}-${i}`} className="rounded-xl border border-white/10 bg-page/40 p-3 text-sm">
                    <p className="text-xs text-ink-dim">{n.admin || "Staff"} · {n.date}</p>
                    <p className="mt-1 whitespace-pre-wrap text-ink">{n.message}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-xs text-ink-dim">No staff notes yet.</p>}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Ticket details">
            <dl className="divide-y divide-white/5">
              <Detail label="Client">
                {t.userid ? (
                  <>
                    <ClientLink id={t.userid} name={client?.fullname || t.name} />
                    <span className="block text-xs text-ink-dim">{client?.email || t.email}</span>
                  </>
                ) : (
                  <>{t.name || "Guest"}<span className="block text-xs text-ink-dim">{t.email}</span></>
                )}
              </Detail>
              <Detail label="Department">{deptName}</Detail>
              <Detail label="Status"><StatusPill status={t.status} /></Detail>
              <Detail label="Priority">{t.priority || "—"}</Detail>
              <Detail label="Opened">{t.date || "—"}</Detail>
              <Detail label="Last reply">{t.lastreply || "—"}</Detail>
              <Detail label="Assigned admin">{t.admin || "—"}</Detail>
              <Detail label="CC">{t.cc || "—"}</Detail>
              <Detail label="Related service">{t.service || "—"}</Detail>
            </dl>
          </Card>

          <Card title="Ticket properties">
            <form action={updateTicketAction} className="space-y-3">
              <input type="hidden" name="ticketid" value={id} />
              <input type="hidden" name="back" value={back} />
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Subject</span>
                <input name="subject" defaultValue={t.subject} className={field} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Status</span>
                  <select name="status" defaultValue={t.status} className={field}>
                    {statuses.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Priority</span>
                  <select name="priority" defaultValue={t.priority} className={field}>
                    {priorities.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
              </div>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Department</span>
                <select name="deptid" defaultValue={String(t.deptid || "")} className={field}>
                  {depts.length === 0 ? <option value="">— keep current —</option> : null}
                  {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
              <button className="btn btn-primary !px-5 !py-2 text-sm">Update ticket</button>
            </form>
          </Card>

          <details className="rounded-2xl border border-bad/25 bg-surface p-5">
            <summary className="cursor-pointer text-sm font-semibold text-bad">Danger zone</summary>
            <form action={deleteTicketAction} className="mt-4">
              <input type="hidden" name="ticketid" value={id} />
              <input type="hidden" name="back" value={back} />
              <ConfirmSubmit
                label="Delete ticket permanently"
                message={`Permanently delete ticket #${t.tid || t.id} and all its replies and notes? This cannot be undone.`}
                className="rounded-lg border border-bad/40 px-3 py-1.5 text-xs font-semibold text-bad transition hover:bg-bad/10"
              />
            </form>
          </details>
        </div>
      </div>
    </div>
  );
}
