import Link from "next/link";
import { notFound } from "next/navigation";
import { backend, BackendError } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, fmtMoney, PageTitle, StatusBadge } from "@/components/PortalUi";
import { AutoRenewToggle, EppCode, IdProtectToggle, LockToggle, NameserverForm } from "@/components/DomainManager";
import type { DomainContactSet } from "@/lib/backend/types";

export const dynamic = "force-dynamic";

const CONTACT_LABELS: [string, string][] = [
  ["First Name", "First name"],
  ["Last Name", "Last name"],
  ["Company Name", "Company"],
  ["Email Address", "Email"],
  ["Address 1", "Address"],
  ["Address 2", "Address 2"],
  ["City", "City"],
  ["State", "State / region"],
  ["Postcode", "Postcode"],
  ["Country", "Country"],
  ["Phone Number", "Phone"],
];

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

function Contacts({ contacts }: { contacts: DomainContactSet | null }) {
  if (!contacts) {
    return <p className="text-sm text-ink-dim">Your registrar does not expose contact details on the website. Use the billing area link below to view them.</p>;
  }
  const sets = ([
    ["registrant", "Registrant"],
    ["admin", "Admin"],
    ["technical", "Technical"],
    ["billing", "Billing"],
  ] as const).filter(([key]) => contacts[key]);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {sets.map(([key, label]) => {
        const set = contacts[key]!;
        return (
          <div key={key} className="rounded-xl border border-line bg-page/40 p-4">
            <h3 className="mb-3 text-xs font-semibold tracking-wider text-ink-dim uppercase">{label}</h3>
            <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
              {CONTACT_LABELS.map(([field, fieldLabel]) =>
                set[field] ? (
                  <div key={field} className={field === "Address 1" || field === "Address 2" || field === "Email Address" ? "sm:col-span-2" : ""}>
                    <dt className="text-xs text-ink-dim">{fieldLabel}</dt>
                    <dd className="break-words text-ink">{set[field]}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          </div>
        );
      })}
    </div>
  );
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
          <a
            href={`https://billing.chvhost.com/clientarea.php?action=domaindetails&id=${d.id}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost mt-4 border border-line !py-2 text-sm"
          >
            More options in billing area
          </a>
        </Card>
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <h2 className="mb-3 font-semibold text-heading">WHOIS contacts</h2>
        {contactsResult.status === "rejected" ? <p className="text-sm text-warn">{readError(contactsResult)}</p> : <Contacts contacts={contacts} />}
        <p className="mt-4 text-xs text-ink-dim">
          Contact details are read-only here to protect your domain. To change the registrant or contact details, open the billing area or contact support.
        </p>
      </section>
    </div>
  );
}
