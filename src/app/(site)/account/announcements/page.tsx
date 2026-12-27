import { backend, BackendError, type Announcement } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, PageTitle } from "@/components/PortalUi";
import { sanitizeAnnouncementHtml } from "@/lib/sanitize";

export const metadata = { title: "Announcements", robots: { index: false } };

export default async function AnnouncementsPage() {
  const c = await requireCustomer("/account/announcements");
  void c;
  let items: Announcement[] = [];
  let problem = "";
  try {
    items = await backend().announcements();
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    problem = e.userMessage;
  }
  return (
    <div className="max-w-3xl space-y-6">
      <PageTitle title="Announcements" />
      <p className="-mt-4 text-sm text-ink-dim">Service updates, new features and notices from CHV Host.</p>
      {problem ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-ink-dim">{problem}</p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink-dim">No announcements right now.</p>
      ) : (
        <div className="space-y-4">
          {items.map((a) => (
            <article key={a.id} className="rounded-2xl border border-line bg-surface p-6">
              <h2 className="font-display text-lg font-bold text-heading">{a.title}</h2>
              <p className="mt-1 text-xs text-ink-dim">{fmtDate(a.date)}</p>
              <div
                className="mt-3 text-sm leading-relaxed text-ink [&_a]:text-blue-400 [&_a]:underline [&_li]:ml-5 [&_ol]:mt-2 [&_ol]:list-decimal [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc"
                dangerouslySetInnerHTML={{ __html: sanitizeAnnouncementHtml(a.body) }}
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
