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
      <h3 className="mb-3 font-semibold text-heading">{title}</h3>
      {children}
    </section>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-8">
      <h2 className="mb-3 text-lg font-bold text-heading">{title}</h2>
      <div className="grid items-start gap-6 xl:grid-cols-2">{children}</div>
    </div>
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

  // the registrar only answers for active domains
  const active = d.status.toLowerCase() === "active";
  const skip = Promise.resolve(null);
  const [nsResult, lockResult, contactsResult, clientResult, tldResult] = await Promise.allSettled([
    active ? b.domainNameservers(c.clientId, domainId) : skip,
    active ? b.domainLock(c.clientId, domainId) : skip,
    active ? b.domainContacts(c.clientId, domainId) : skip,
    b.getClient(c.clientId),
    b.tldPriceList("BDT"),
  ]);
  // renewals are priced in the customer's own WHMCS currency
  const client = clientResult.status === "fulfilled" ? clientResult.value : null;
  const prefix = client?.currencyPrefix || (!client || client.currencyCode === "BDT" ? "৳" : `${client.currencyCode} `);
  // offered only where WHMCS sells it for this extension (or it is already on)
  const tld = d.domain.slice(d.domain.indexOf(".") + 1).toLowerCase();
  const row = tldResult.status === "fulfilled" ? tldResult.value.find((t) => t.tld === tld) : undefined;
  const showIdProtect = d.idProtection || row?.idProtect !== false;
  const nameservers = nsResult.status === "fulfilled" ? (nsResult.value ?? []) : [];
  const lock = lockResult.status === "fulfilled" ? (lockResult.value ?? "unknown") : "unknown";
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

      <Group title="Renewal">
        <Card title="Dates and price">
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
              <dd className="text-heading">{d.recurringAmount > 0 ? `${fmtMoney(d.recurringAmount, prefix)} / ${years === 1 ? "year" : `${years} years`}` : "—"}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-ink-dim">
            Renewal invoices are emailed before the expiry date. Pay the invoice from{" "}
            <Link href="/account/invoices" className="text-accent hover:underline">Invoices</Link>{" "}
            and we renew the domain for you.
          </p>
        </Card>

        <Card title="Auto-renew">
          <AutoRenewToggle domainId={d.id} autoRenew={d.autoRenew} />
        </Card>
      </Group>

      {active ? (
        <>
          <Group title="DNS and contacts">
            <Card title="Nameservers">
              <NameserverForm domainId={d.id} current={nameservers} readError={readError(nsResult)} />
            </Card>

            <Card title="Contact information">
              {contactsResult.status === "rejected" ? (
                <p className="text-sm text-warn">{readError(contactsResult)}</p>
              ) : (
                <ContactEditor domainId={d.id} contacts={contacts} />
              )}
            </Card>
          </Group>

          <Group title="Security and transfer">
            <Card title="Registrar lock">
              <LockToggle domainId={d.id} locked={lock} />
            </Card>

            <Card title="Transfer / EPP code">
              <EppCode domainId={d.id} />
            </Card>

            {showIdProtect ? (
              <Card title="ID protection">
                <IdProtectToggle domainId={d.id} enabled={d.idProtection} />
              </Card>
            ) : null}
          </Group>
        </>
      ) : (
        <p className="mt-8 rounded-2xl border border-line bg-surface p-5 text-sm text-ink">
          {/^pending/i.test(d.status)
            ? "Nameservers, contacts, lock and EPP code appear here once the domain is active."
            : "Nameservers, contacts, lock and EPP code are only available while the domain is active. Please contact support if you want it back."}
        </p>
      )}
    </div>
  );
}
