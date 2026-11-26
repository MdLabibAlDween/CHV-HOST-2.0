import { getLeads } from "@/lib/content";
import { requireAdmin } from "@/lib/admin-auth";
import { PageHead } from "../../ui";
import { deleteLeadAction } from "../../actions";
import { ConfirmButton } from "../../ConfirmButton";

export default async function LeadsAdmin() {
  // the layout's check runs in parallel with this page, so check here before loading any data
  await requireAdmin();
  const leads = await getLeads();
  return (
    <div className="max-w-5xl space-y-8">
      <PageHead title="Leads" sub="Messages from the contact and quote forms, newest first." />
      {leads.length === 0 ? <p className="rounded-2xl border border-white/10 bg-surface p-8 text-center text-ink-dim">No messages yet.</p> : null}
      <div className="space-y-3">
        {leads.map((l) => (
          <article key={l.id} className="rounded-2xl border border-white/10 bg-surface p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold text-heading">{l.subject}</h2>
              <div className="flex items-center gap-3">
                <time className="text-xs text-ink-dim">{new Date(l.at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })}</time>
                <form action={deleteLeadAction}>
                  <input type="hidden" name="id" value={l.id} />
                  <ConfirmButton message={`Delete the message from ${l.name}? This cannot be undone.`} />
                </form>
              </div>
            </div>
            <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-ink-dim">
              <span>{l.name}</span>
              <a href={`mailto:${l.email}`} className="text-accent hover:underline">{l.email}</a>
              {l.phone ? <a href={`tel:${l.phone}`} className="hover:text-heading">{l.phone}</a> : null}
              {l.page ? <span>from {l.page}</span> : null}
              {l.department ? <span className="rounded-full bg-primary/15 px-2 text-xs leading-5 font-semibold text-accent">{l.department}</span> : null}
              {l.site ? <span>site: {l.site}</span> : null}
            </p>
            <p className="mt-3 rounded-xl bg-page/60 p-4 text-sm whitespace-pre-wrap text-ink">{l.message}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
