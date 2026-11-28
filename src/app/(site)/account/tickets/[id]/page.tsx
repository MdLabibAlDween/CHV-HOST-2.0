import Link from "next/link";
import { notFound } from "next/navigation";
import { backend, BackendError } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, PageTitle, StatusBadge } from "@/components/PortalUi";
import { CloseTicketButton, TicketReplyForm } from "@/components/AccountForms";

export const metadata = { title: "Support ticket", robots: { index: false } };

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ticketId = Number(id);
  const c = await requireCustomer(`/account/tickets/${ticketId || ""}`);
  if (!Number.isInteger(ticketId) || ticketId <= 0) notFound();
  let t;
  try {
    t = await backend().ticket(c.clientId, ticketId);
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    return (
      <div className="max-w-3xl">
        <Link href="/account/tickets" className="text-sm text-ink-dim hover:text-heading">
          ← All tickets
        </Link>
        <p className="mt-6 rounded-2xl border border-line bg-surface p-6 text-ink-dim">{e.userMessage}</p>
      </div>
    );
  }
  if (!t) notFound();
  return (
    <div className="max-w-3xl">
      <Link href="/account/tickets" className="text-sm text-ink-dim hover:text-heading">
        ← All tickets
      </Link>
      <PageTitle title={t.subject}>
        <div className="flex items-center gap-3">
          <StatusBadge status={t.status} />
          {t.status === "Closed" ? null : <CloseTicketButton ticketId={t.id} />}
        </div>
      </PageTitle>
      <p className="-mt-4 mb-6 text-sm text-ink-dim">
        #{t.tid} · {t.department}
      </p>

      <ol className="space-y-3">
        {t.messages.map((m, i) => (
          <li key={i} className={`rounded-2xl border p-5 ${m.staff ? "border-primary/40 bg-primary/10" : "border-line bg-surface"}`}>
            <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-semibold text-heading">{m.staff ? `${m.name} · CHV Host` : m.name}</span>
              <time className="text-xs text-ink-dim">{fmtDate(m.date)}</time>
            </p>
            <div className="mt-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-ink">{m.message}</div>
          </li>
        ))}
      </ol>

      {t.status === "Closed" ? (
        <p className="mt-6 text-sm text-ink-dim">
          This ticket is closed.{" "}
          <Link href="/account/tickets" className="text-accent hover:underline">
            Open a new ticket
          </Link>{" "}
          if you still need help.
        </p>
      ) : (
        <section className="mt-6 rounded-2xl border border-line bg-surface p-6">
          <TicketReplyForm ticketId={t.id} />
        </section>
      )}
    </div>
  );
}
