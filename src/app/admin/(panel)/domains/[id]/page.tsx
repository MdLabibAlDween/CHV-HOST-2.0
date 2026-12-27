import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import {
  adminCurrencies,
  adminPaymentMethods,
  attempt,
  domainLockStatus,
  domainNameservers,
  domainWhois,
  getClientDetails,
  getDomain,
  type WhoisType,
} from "@/lib/admin-whmcs";
import { Card, Notice, PageHead, field } from "../../../ui";
import { BackLink, ClientLink, Detail, ErrorNotice, Flash, StatusPill, one, type SP } from "../../../whmcs-ui";
import { ConfirmSubmit } from "../../../ConfirmSubmit";
import {
  domainEppAction,
  domainIdProtectAction,
  domainLockAction,
  domainNameserversAction,
  domainRegisterAction,
  domainReleaseAction,
  domainRenewAction,
  domainTransferAction,
  domainWhoisAction,
  updateDomainAction,
} from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

const DOMAIN_STATUSES = ["Active", "Pending", "Pending Transfer", "Grace", "Redemption", "Expired", "Cancelled", "Fraud", "Transferred Away"];
const WHOIS_TYPES: WhoisType[] = ["Registrant", "Admin", "Tech", "Billing"];
const WHOIS_FIELDS: [string, string, string][] = [
  ["first_name", "First name", "First_Name"],
  ["last_name", "Last name", "Last_Name"],
  ["company_name", "Company", "Company_Name"],
  ["email", "Email", "Email_Address"],
  ["address1", "Address 1", "Address_1"],
  ["address2", "Address 2", "Address_2"],
  ["city", "City", "City"],
  ["state", "State", "State"],
  ["postcode", "Postcode", "Postcode"],
  ["country", "Country", "Country"],
  ["phone", "Phone", "Phone_Number"],
];

const money = (prefix: string, n: number) => `${prefix}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function DomainDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requireAdmin();
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const back = `/admin/domains/${id}`;

  // everything except the client lookup only needs the domain id: start it all together
  const [domRes, curRes, pmRes, nsRes, lockRes, whoisRes, cookieStore] = await Promise.all([
    attempt(() => getDomain(id)),
    attempt(() => adminCurrencies()),
    attempt(() => adminPaymentMethods()),
    attempt(() => domainNameservers(id)),
    attempt(() => domainLockStatus(id)),
    attempt(() => domainWhois(id)),
    cookies(),
  ]);
  if (domRes.error) {
    return (
      <div className="max-w-4xl space-y-6">
        <BackLink href="/admin/domains">Domains</BackLink>
        <PageHead title={`Domain #${id}`} />
        <Flash ok={one(sp.ok)} err={one(sp.err)} />
        <ErrorNotice error={domRes.error} />
      </div>
    );
  }
  const dm = domRes.data;
  if (!dm) notFound();
  const clientRes = await attempt(() => getClientDetails(dm.userid));
  const client = clientRes.data;
  const currencies = curRes.data ?? [];
  const methods = pmRes.data ?? [];
  const prefix = currencies.find((x) => x.code === client?.currencyCode)?.prefix ?? "";
  const ns = nsRes.data ?? [];
  const lock = lockRes.data ?? "unknown";
  const whois = whoisRes.data ?? {};
  const epp = cookieStore.get("chv_admin_epp")?.value ?? "";
  const statuses = [...new Set([dm.status, ...DOMAIN_STATUSES].filter(Boolean))];

  return (
    <div className="max-w-6xl space-y-6">
      <BackLink href="/admin/domains">Domains</BackLink>
      <PageHead title={dm.domainname} sub={`Domain #${dm.id}${dm.regtype ? ` · ${dm.regtype}` : ""}`}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={dm.status} />
          <Link href={`/admin/clients/${dm.userid}`} className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Client #{dm.userid}</Link>
        </div>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      {epp ? (
        <Notice tone="good">
          EPP / transfer code (visible for 3 minutes): <code className="rounded bg-page/60 px-2 py-0.5 font-mono text-heading">{epp}</code>
        </Notice>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card title="Domain details">
            {clientRes.error ? <div className="mb-4"><ErrorNotice error={clientRes.error} /></div> : null}
            <dl className="divide-y divide-white/5">
              <Detail label="Client"><ClientLink id={dm.userid} name={client?.fullname} />{client ? <span className="block text-xs text-ink-dim">{client.email}</span> : null}</Detail>
              <Detail label="Status"><StatusPill status={dm.status} /></Detail>
              <Detail label="Registrar">{dm.registrar || "—"}</Detail>
              <Detail label="Registration type">{dm.regtype || "—"}</Detail>
              <Detail label="Registration period">{dm.regperiod ? `${dm.regperiod} year${dm.regperiod === 1 ? "" : "s"}` : "—"}</Detail>
              <Detail label="Registration date">{dm.regdate || "—"}</Detail>
              <Detail label="Expiry date">{dm.expirydate || "—"}</Detail>
              <Detail label="Next due date">{dm.nextduedate || "—"}</Detail>
              <Detail label="Recurring amount"><span className="font-mono">{money(prefix, dm.recurringamount)}</span></Detail>
              <Detail label="First payment amount"><span className="font-mono">{money(prefix, dm.firstpaymentamount)}</span></Detail>
              <Detail label="Payment method">{methods.find((m) => m.module === dm.paymentmethod)?.name ?? (dm.paymentmethod || "—")}</Detail>
              <Detail label="Auto-renew">{dm.donotrenew ? "Off (Do Not Renew is set)" : "On"}</Detail>
              <Detail label="DNS management">{dm.dnsmanagement ? "Enabled" : "Disabled"}</Detail>
              <Detail label="Email forwarding">{dm.emailforwarding ? "Enabled" : "Disabled"}</Detail>
              <Detail label="ID protection">{dm.idprotection ? "Enabled" : "Disabled"}</Detail>
              <Detail label="Subscription ID">{dm.subscriptionid || "—"}</Detail>
              <Detail label="Admin notes">{dm.notes || "—"}</Detail>
            </dl>
          </Card>

          <Card title="Nameservers" sub="Updated at the registrar with DomainUpdateNameservers.">
            {nsRes.error ? <Notice tone="warn">{nsRes.error}</Notice> : (
              <>
                {ns.length ? <p className="mb-3 text-sm text-ink-dim">Current at registrar: <span className="font-mono text-xs text-ink">{ns.join(", ")}</span></p> : null}
                <form action={domainNameserversAction} className="grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="domainid" value={id} />
                  <input type="hidden" name="back" value={back} />
                  {[0, 1, 2, 3, 4].map((n) => (
                    <label key={n} className="block text-sm">
                      <span className="mb-1.5 block font-medium text-ink">Nameserver {n + 1}{n < 2 ? " *" : " (optional)"}</span>
                      <input name={`ns${n + 1}`} defaultValue={ns[n] ?? ""} required={n < 2} placeholder={`ns${n + 1}.example.com`} className={field} />
                    </label>
                  ))}
                  <div className="sm:col-span-2 flex justify-end">
                    <button className="btn btn-primary !px-5 !py-2.5 text-sm">Update nameservers</button>
                  </div>
                </form>
              </>
            )}
          </Card>

          <details className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
            <summary className="cursor-pointer font-semibold text-heading">Edit domain details</summary>
            <form action={updateDomainAction} className="mt-5 space-y-5">
              <input type="hidden" name="domainid" value={id} />
              <input type="hidden" name="back" value={back} />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Status</span>
                  <select name="status" defaultValue={dm.status} className={field}>
                    {statuses.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Registrar</span>
                  <input name="registrar" defaultValue={dm.registrar} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Registration period (years)</span>
                  <input name="regperiod" inputMode="numeric" defaultValue={dm.regperiod ? String(dm.regperiod) : ""} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Payment method</span>
                  <select name="paymentmethod" defaultValue={dm.paymentmethod} className={field}>
                    <option value="">— unchanged —</option>
                    {methods.map((m) => <option key={m.module} value={m.module}>{m.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Registration date</span>
                  <input name="regdate" type="date" defaultValue={dm.regdate?.slice(0, 10)} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Next due date</span>
                  <input name="nextduedate" type="date" defaultValue={dm.nextduedate?.slice(0, 10)} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Expiry date</span>
                  <input name="expirydate" type="date" defaultValue={dm.expirydate?.slice(0, 10)} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Recurring amount</span>
                  <input name="recurringamount" inputMode="decimal" defaultValue={String(dm.recurringamount)} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">First payment amount</span>
                  <input name="firstpaymentamount" inputMode="decimal" defaultValue={String(dm.firstpaymentamount)} className={field} />
                </label>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="donotrenew" defaultChecked={dm.donotrenew} className="h-4 w-4 accent-[var(--brand-primary)]" />
                  Do not renew (turn auto-renew off)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="dnsmanagement" defaultChecked={dm.dnsmanagement} className="h-4 w-4 accent-[var(--brand-primary)]" />
                  DNS management
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="emailforwarding" defaultChecked={dm.emailforwarding} className="h-4 w-4 accent-[var(--brand-primary)]" />
                  Email forwarding
                </label>
              </div>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Admin notes</span>
                <textarea name="notes" rows={2} defaultValue={dm.notes} className={field} />
              </label>
              <div className="flex justify-end"><button className="btn btn-primary !px-6 !py-2.5 text-sm">Save domain</button></div>
            </form>
          </details>

          <details className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
            <summary className="cursor-pointer font-semibold text-heading">WHOIS contacts</summary>
            <div className="mt-4 space-y-4">
              {whoisRes.error ? <Notice tone="warn">{whoisRes.error}</Notice> : null}
              {WHOIS_TYPES.map((type) => {
                const raw = whois[type] ?? {};
                return (
                  <details key={type} className="rounded-xl border border-white/10 bg-page/40 p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-heading">{type} contact</summary>
                    {Object.keys(raw).length === 0 ? <p className="mt-2 text-xs text-ink-dim">The registrar did not return this contact. You can still fill it in and save.</p> : null}
                    <form action={domainWhoisAction} className="mt-4 grid gap-3 sm:grid-cols-2">
                      <input type="hidden" name="domainid" value={id} />
                      <input type="hidden" name="type" value={type} />
                      <input type="hidden" name="back" value={back} />
                      {WHOIS_FIELDS.map(([formName, label, xmlTag]) => (
                        <label key={formName} className="block text-sm">
                          <span className="mb-1.5 block text-xs font-medium text-ink-dim">{label}</span>
                          <input name={`whois_${formName}`} defaultValue={raw[xmlTag] ?? raw[formName] ?? ""} className={field} />
                        </label>
                      ))}
                      <div className="sm:col-span-2 flex justify-end">
                        <button className="btn btn-primary !px-5 !py-2 text-sm">Save {type} contact</button>
                      </div>
                    </form>
                  </details>
                );
              })}
            </div>
          </details>
        </div>

        <div className="space-y-6">
          <Card title="Registrar lock & ID protection">
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-page/40 p-3">
                <div>
                  <p className="font-medium text-ink">Registrar lock: {lock === "locked" ? "Locked" : lock === "unlocked" ? "Unlocked" : "Unknown"}</p>
                  {lockRes.error ? <p className="mt-1 max-w-xs text-xs text-warn">{lockRes.error}</p> : null}
                </div>
                <form action={domainLockAction}>
                  <input type="hidden" name="domainid" value={id} />
                  <input type="hidden" name="back" value={back} />
                  <input type="hidden" name="locked" value={lock === "locked" ? "0" : "1"} />
                  <ConfirmSubmit
                    label={lock === "locked" ? "Unlock domain" : "Lock domain"}
                    message={lock === "locked" ? `Unlock ${dm.domainname} at the registrar? It can then be transferred out.` : `Lock ${dm.domainname} at the registrar?`}
                  />
                </form>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-page/40 p-3">
                <p className="font-medium text-ink">ID protection: {dm.idprotection ? "Enabled" : "Disabled"}</p>
                <form action={domainIdProtectAction}>
                  <input type="hidden" name="domainid" value={id} />
                  <input type="hidden" name="back" value={back} />
                  <input type="hidden" name="enabled" value={dm.idprotection ? "0" : "1"} />
                  <ConfirmSubmit
                    label={dm.idprotection ? "Turn ID protection off" : "Turn ID protection on"}
                    message={`${dm.idprotection ? "Disable" : "Enable"} ID protection for ${dm.domainname}? The registrar may charge for enabling it.`}
                  />
                </form>
              </div>
            </div>
          </Card>

          <Card title="EPP / transfer code">
            <p className="text-sm text-ink-dim">Asks the registrar for the transfer code. Some registrars email it to the client instead of returning it here.</p>
            <form action={domainEppAction} className="mt-3">
              <input type="hidden" name="domainid" value={id} />
              <input type="hidden" name="back" value={back} />
              <ConfirmSubmit label="Request EPP code" message={`Request the EPP / transfer code for ${dm.domainname}?`} />
            </form>
          </Card>

          <Card title="Renew domain" sub="Creates a renewal request / invoice at the registrar.">
            <form action={domainRenewAction} className="space-y-3">
              <input type="hidden" name="domainid" value={id} />
              <input type="hidden" name="back" value={back} />
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Renew for (years)</span>
                <input name="regperiod" inputMode="numeric" defaultValue={String(dm.regperiod || 1)} className={field} />
              </label>
              <ConfirmSubmit
                label="Renew domain"
                message={`Request a ${dm.regperiod || 1}-year renewal for ${dm.domainname}? This may charge the registrar and create an invoice.`}
                className="btn btn-primary !px-5 !py-2.5 text-sm"
              />
            </form>
          </Card>

          <details className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
            <summary className="cursor-pointer font-semibold text-heading">Registrar actions</summary>
            <div className="mt-4 space-y-4">
              <form action={domainRegisterAction}>
                <input type="hidden" name="domainid" value={id} />
                <input type="hidden" name="back" value={back} />
                <ConfirmSubmit
                  label="Register at registrar"
                  message={`Send the registration request for ${dm.domainname} to ${dm.registrar || "the registrar"}?`}
                />
              </form>
              <form action={domainTransferAction} className="space-y-2">
                <input type="hidden" name="domainid" value={id} />
                <input type="hidden" name="back" value={back} />
                <input name="eppcode" placeholder="EPP code (optional if already saved)" className={field} />
                <ConfirmSubmit label="Start transfer at registrar" message={`Send the transfer request for ${dm.domainname} to the registrar?`} />
              </form>
              <form action={domainReleaseAction} className="space-y-2 rounded-xl border border-bad/30 bg-bad/5 p-3">
                <input type="hidden" name="domainid" value={id} />
                <input type="hidden" name="back" value={back} />
                <input name="newtag" required placeholder="New registrar tag" className={field} />
                <ConfirmSubmit
                  label="Release domain to new tag"
                  message={`RELEASE ${dm.domainname} to a new registrar tag? This moves the domain away from your registrar account.`}
                  className="rounded-lg border border-bad/40 px-3 py-1.5 text-xs font-semibold text-bad transition hover:bg-bad/10"
                />
              </form>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
