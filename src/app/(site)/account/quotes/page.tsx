import { backend, BackendError, type CustomerQuote } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { Empty, fmtDate, fmtMoney, PageTitle, StatusBadge } from "@/components/PortalUi";
import { AcceptQuoteForm } from "@/components/PortalForms";

export const metadata = { title: "Quotes", robots: { index: false } };

const STAGE_LABEL: Record<string, string> = {
  Draft: "Draft",
  Delivered: "Waiting for your response",
  "On Hold": "On hold",
  Accepted: "Accepted",
  Lost: "Declined",
  Dead: "Expired",
};

function QuoteCard({ q }: { q: CustomerQuote }) {
  const canAccept = /delivered/i.test(q.stage);
  return (
    <article className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-heading">{q.subject || `Quote #${q.id}`}</h2>
          <p className="mt-1 text-xs text-ink-dim">
            Quote #{q.id} · {fmtDate(q.dateCreated)}
            {q.validUntil && !q.validUntil.startsWith("0000") ? ` · valid until ${fmtDate(q.validUntil)}` : ""}
          </p>
        </div>
        <span className="flex items-center gap-2">
          <span className="font-mono text-sm font-semibold text-heading">{fmtMoney(q.total, q.currencyPrefix)}</span>
          <StatusBadge status={STAGE_LABEL[q.stage] ?? q.stage} />
        </span>
      </div>

      {q.items.length ? (
        <div className="mt-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[460px] text-left text-sm">
            <thead className="border-b border-line bg-surface-2 text-xs text-ink-dim uppercase">
              <tr>
                <th className="p-3">Item</th>
                <th className="p-3 text-right">Qty</th>
                <th className="p-3 text-right">Unit price</th>
                <th className="p-3 text-right">Line total</th>
              </tr>
            </thead>
            <tbody>
              {q.items.map((it) => (
                <tr key={it.id} className="border-b border-line last:border-0">
                  <td className="p-3 text-ink">{it.description}</td>
                  <td className="p-3 text-right font-mono text-xs">{it.quantity}</td>
                  <td className="p-3 text-right font-mono text-xs">{fmtMoney(it.unitPrice, q.currencyPrefix)}</td>
                  <td className="p-3 text-right font-mono text-heading">{fmtMoney(Math.max(0, it.unitPrice * it.quantity - it.discount), q.currencyPrefix)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {q.notes ? <p className="mt-4 rounded-xl bg-surface-2 p-4 text-sm whitespace-pre-wrap text-ink">{q.notes}</p> : null}

      {canAccept ? (
        <div className="mt-5 border-t border-line pt-4">
          <p className="mb-3 text-sm text-ink-dim">Happy with this quote? Accept it and we will create an invoice you can pay online.</p>
          <AcceptQuoteForm quoteId={q.id} />
        </div>
      ) : q.dateAccepted ? (
        <p className="mt-4 text-xs text-good">Accepted on {fmtDate(q.dateAccepted)}</p>
      ) : null}
      {!canAccept && q.stage === "Draft" ? <p className="mt-4 text-xs text-ink-dim">This quote is still being prepared.</p> : null}
    </article>
  );
}

export default async function QuotesPage() {
  const c = await requireCustomer("/account/quotes");
  let quotes: CustomerQuote[] = [];
  let problem = "";
  try {
    quotes = await backend().quotes(c.clientId);
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    problem = e.userMessage;
  }
  return (
    <div className="space-y-6">
      <PageTitle title="Quotes" />
      <p className="-mt-4 text-sm text-ink-dim">Custom proposals we have prepared for you. Accept a quote to turn it into an invoice.</p>
      {problem ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-ink-dim">{problem}</p>
      ) : quotes.length === 0 ? (
        <Empty text="No quotes yet. Ask us for a custom quote any time." />
      ) : (
        <div className="space-y-4">
          {quotes.map((q) => (
            <QuoteCard key={q.id} q={q} />
          ))}
        </div>
      )}
    </div>
  );
}
