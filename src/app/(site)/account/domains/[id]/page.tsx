import Link from "next/link";
import { notFound } from "next/navigation";
import { backend, BackendError } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, fmtMoney, PageTitle, StatusBadge } from "@/components/PortalUi";
import { AutoRenewToggle, ContactEditor, EppCode, IdProtectToggle, LockToggle, NameserverForm } from "@/components/DomainManager";

export const dynamic = "force-dynamic";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="mb-3 font-semibold text-heading">{title}</h2>
      {children}
    </section>
  );
}

function readError(r: PromiseSettledResult<unknown>): string | undefined {
  if (r.status === "fulfilled") return undefined;
  return r.reason instanceof BackendError
    ? r.reason.userMessage
    : "We could not read this from the registrar just now. Please refresh in a minute.";
}

export default async function DomainPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const domainId = Number(id);
  const c = await requireCustomer(`/account/domains/${domainId || ""}`);
  if (!Number.isInteger(domainId) || domainId <= 0) notFound();

  const b = backend();
  const d = await b.domain(c.clientId, domainId);
  if (!d) notFound();

  const [nsResult, lockResult, contactsResult] = await Promise.allSettled([
    b.domainNameservers(c.clientId, domainId),
    b.domainLock(c.clientId, domainId),
    b.domainContacts(c.clientId, domainId),
  ]);
  const nameservers = nsResult.status === "fulfilled" ? nsResult.value : [];
  const lock = lockResult.status === "fulfilled" ? lockResult.value : "unknown";
  const contacts = contactsResult.status === "fulfilled" ? contactsResult.value : null;
  const years = d.regPeriod || 1;

  return (
    <div>
      <Link href="/account/domains" className="text-sm text-ink-dim hover:text-heading">
        ← All domains
      </Link>
      <PageTitle title={d.domain}>
        <StatusBadge status={d.status} />
      </PageTitle>
      <p className="-mt-4 mb-6 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-dim">
        <span>Registrar: <span className="text-ink">{d.registrar || "—"}</span></span>
        <span>Registered: <span className="text-ink">{fmtDate(d.registrationDate)}</span></span>
        <span>Expires: <span className="text-ink">{fmtDate(d.expiryDate)}</span></span>
      </p>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Nameservers">
          <NameserverForm domainId={d.id} current={nameservers} readError={readError(nsResult)} />
        </Card>

        <Card title="Registrar lock">
          <LockToggle domainId={d.id} locked={lock} />
        </Card>

        <Card title="Auto-renew">
          <AutoRenewToggle domainId={d.id} autoRenew={d.autoRenew} />
        </Card>

        <Card title="ID protection">
          <IdProtectToggle domainId={d.id} enabled={d.idProtection} />
        </Card>

        <Card title="Transfer / EPP code">
          <EppCode domainId={d.id} />
        </Card>

        <Card title="Renewal">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-ink-dim">Next due</dt>
              <dd className="text-heading">{fmtDate(d.nextDueDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-dim">Expiry</dt>
              <dd className="text-heading">{fmtDate(d.expiryDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-dim">Renewal period</dt>
              <dd className="text-heading">{years} {years === 1 ? "year" : "years"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-dim">Renewal price</dt>
              <dd className="text-heading">{d.recurringAmount > 0 ? `${fmtMoney(d.recurringAmount, "৳")} / ${years === 1 ? "year" : `${years} years`}` : "—"}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-ink-dim">
            Renewal invoices are emailed before the expiry date. Pay the invoice from{" "}
            <Link href="/account/invoices" className="text-accent hover:underline">Invoices</Link>{" "}
            and we renew the domain for you.
          </p>
        </Card>
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <h2 className="mb-3 font-semibold text-heading">Contact information</h2>
        {contactsResult.status === "rejected" ? (
          <p className="text-sm text-warn">{readError(contactsResult)}</p>
        ) : (
          <ContactEditor domainId={d.id} contacts={contacts} />
        )}
      </section>
    </div>
  );
}
