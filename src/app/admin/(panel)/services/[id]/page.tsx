import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { adminCurrencies, adminPaymentMethods, attempt, getAdminProducts, getClientDetails, getService } from "@/lib/admin-whmcs";
import { Card, Notice, PageHead, field } from "../../../ui";
import { BackLink, ClientLink, Detail, ErrorNotice, Flash, StatusPill, one, type SP } from "../../../whmcs-ui";
import { ConfirmSubmit } from "../../../ConfirmSubmit";
import { serviceModuleAction, updateServiceAction, upgradeServiceAction } from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

const SERVICE_STATUSES = ["Pending", "Active", "Suspended", "Terminated", "Cancelled", "Fraud"];
const CYCLES_FORM = ["One-Time", "Monthly", "Quarterly", "Semi-Annually", "Annually", "Biennially", "Triennially", "Free Account"];
const UPGRADE_CYCLES = ["monthly", "quarterly", "semiannually", "annually", "biennially", "triennially"];

const money = (prefix: string, n: number) => `${prefix}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function ServiceDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requireAdmin();
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const back = `/admin/services/${id}`;

  const svcRes = await attempt(() => getService(id));
  if (svcRes.error) {
    return (
      <div className="max-w-4xl space-y-6">
        <BackLink href="/admin/services">Services</BackLink>
        <PageHead title={`Service #${id}`} />
        <Flash ok={one(sp.ok)} err={one(sp.err)} />
        <ErrorNotice error={svcRes.error} />
      </div>
    );
  }
  const sv = svcRes.data;
  if (!sv) notFound();

  const [clientRes, prodRes, pmRes, curRes] = await Promise.all([
    attempt(() => getClientDetails(sv.clientid)),
    attempt(() => getAdminProducts()),
    attempt(() => adminPaymentMethods()),
    attempt(() => adminCurrencies()),
  ]);
  const client = clientRes.data;
  const products = prodRes.data ?? [];
  const methods = pmRes.data ?? [];
  const currencies = curRes.data ?? [];
  const prefix = currencies.find((x) => x.code === client?.currencyCode)?.prefix ?? "";
  const defaultMethod = methods.find((m) => m.module === sv.paymentmethod)?.module ?? methods[0]?.module ?? "";
  const cycleOptions = [...new Set([sv.billingcycle, ...CYCLES_FORM].filter(Boolean))];
  const upgradeCycle = sv.billingcycle.toLowerCase().replace(/[^a-z]/g, "") || "monthly";

  return (
    <div className="max-w-6xl space-y-6">
      <BackLink href="/admin/services">Services</BackLink>
      <PageHead title={`Service #${sv.id} · ${sv.name}`} sub={sv.groupname || undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={sv.status} />
          <Link href={`/admin/clients/${sv.clientid}`} className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Client #{sv.clientid}</Link>
          {sv.orderid ? <Link href={`/admin/orders/${sv.orderid}`} className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Order #{sv.orderid}</Link> : null}
        </div>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card title="Service details">
            {clientRes.error ? <div className="mb-4"><ErrorNotice error={clientRes.error} /></div> : null}
            <dl className="divide-y divide-white/5">
              <Detail label="Client"><ClientLink id={sv.clientid} name={client?.fullname} />{client ? <span className="block text-xs text-ink-dim">{client.email}</span> : null}</Detail>
              <Detail label="Product">{sv.name} <span className="text-xs text-ink-dim">PID {sv.pid} · {sv.groupname}</span></Detail>
              <Detail label="Status"><StatusPill status={sv.status} /></Detail>
              <Detail label="Domain">{sv.domain || "—"}</Detail>
              <Detail label="Billing cycle">{sv.billingcycle || "—"}</Detail>
              <Detail label="Recurring amount"><span className="font-mono">{money(prefix, sv.recurringamount)}</span></Detail>
              <Detail label="First payment"><span className="font-mono">{money(prefix, sv.firstpaymentamount)}</span></Detail>
              <Detail label="Registration date">{sv.regdate || "—"}</Detail>
              <Detail label="Next due date">{sv.nextduedate || "—"}</Detail>
              <Detail label="Payment method">{sv.paymentmethodname || sv.paymentmethod || "—"}</Detail>
              <Detail label="Username">{sv.username || "—"}</Detail>
              <Detail label="Password">{sv.password ? <code className="rounded bg-page/60 px-1.5 py-0.5">{sv.password}</code> : "—"}</Detail>
              <Detail label="Server">{sv.servername ? `${sv.servername}${sv.serverip ? ` (${sv.serverip})` : ""}${sv.serverhostname ? ` · ${sv.serverhostname}` : ""}` : "—"}</Detail>
              <Detail label="Dedicated IP">{sv.dedicatedip || "—"}</Detail>
              <Detail label="Assigned IPs">{sv.assignedips || "—"}</Detail>
              <Detail label="Suspension reason">{sv.suspensionreason || "—"}</Detail>
              <Detail label="Subscription ID">{sv.subscriptionid || "—"}</Detail>
              <Detail label="Disk usage">{sv.disklimit ? `${sv.diskusage} / ${sv.disklimit} MB` : `${sv.diskusage} MB`}</Detail>
              <Detail label="Bandwidth usage">{sv.bwlimit ? `${sv.bwusage} / ${sv.bwlimit} MB` : `${sv.bwusage} MB`}</Detail>
              <Detail label="Last update">{sv.lastupdate && !sv.lastupdate.startsWith("0000-00-00") ? sv.lastupdate : "—"}</Detail>
              <Detail label="Admin notes">{sv.notes || "—"}</Detail>
              <Detail label="Custom fields">
                {sv.customfields.length === 0 ? "—" : (
                  <ul className="space-y-1">
                    {sv.customfields.map((f) => (
                      <li key={`${f.id}-${f.name}`}><span className="text-ink-dim">{f.name}:</span> <span className="font-mono text-xs">{f.value || "—"}</span></li>
                    ))}
                  </ul>
                )}
              </Detail>
              <Detail label="Config options">
                {sv.configoptions.length === 0 ? "—" : (
                  <ul className="space-y-1">
                    {sv.configoptions.map((o) => (
                      <li key={`${o.id}-${o.option}`}><span className="text-ink-dim">{o.option}:</span> <span className="font-mono text-xs">{o.value || "—"}</span></li>
                    ))}
                  </ul>
                )}
              </Detail>
            </dl>
          </Card>

          <details className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
            <summary className="cursor-pointer font-semibold text-heading">Edit service</summary>
            <form action={updateServiceAction} className="mt-5 space-y-5">
              <input type="hidden" name="serviceid" value={id} />
              <input type="hidden" name="back" value={back} />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="block text-sm lg:col-span-2">
                  <span className="mb-1.5 block font-medium text-ink">Domain</span>
                  <input name="domain" defaultValue={sv.domain} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Status</span>
                  <select name="status" defaultValue={sv.status} className={field}>
                    {[...new Set([sv.status, ...SERVICE_STATUSES].filter(Boolean))].map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Billing cycle</span>
                  <select name="billingcycle" defaultValue={sv.billingcycle} className={field}>
                    {cycleOptions.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Next due date</span>
                  <input name="nextduedate" type="date" defaultValue={sv.nextduedate?.slice(0, 10)} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Termination date</span>
                  <input name="terminationdate" type="date" className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Recurring amount</span>
                  <input name="recurringamount" inputMode="decimal" defaultValue={String(sv.recurringamount)} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">First payment amount</span>
                  <input name="firstpaymentamount" inputMode="decimal" defaultValue={String(sv.firstpaymentamount)} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Payment method</span>
                  <select name="paymentmethod" defaultValue={sv.paymentmethod} className={field}>
                    <option value="">— unchanged —</option>
                    {methods.map((m) => <option key={m.module} value={m.module}>{m.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Username</span>
                  <input name="serviceusername" defaultValue={sv.username} className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">New password (optional)</span>
                  <input name="servicepassword" type="text" placeholder="Leave blank to keep current" className={field} />
                </label>
              </div>
              {sv.customfields.length ? (
                <div>
                  <p className="mb-2 text-sm font-medium text-ink">Custom fields</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {sv.customfields.map((f) => (
                      <label key={f.id} className="block text-sm">
                        <span className="mb-1.5 block text-xs font-medium text-ink-dim">{f.name} <span className="font-mono">#{f.id}</span></span>
                        <input name={`cf_${f.id}`} defaultValue={f.value} className={field} />
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Admin notes</span>
                <textarea name="notes" rows={2} defaultValue={sv.notes} className={field} />
              </label>
              <div className="flex justify-end"><button className="btn btn-primary !px-6 !py-2.5 text-sm">Save service</button></div>
            </form>
          </details>
        </div>

        <div className="space-y-6">
          <Card title="Server module actions" sub="Runs the product's provisioning module (cPanel, Virtualizor, etc.).">
            <div className="space-y-4">
              <form action={serviceModuleAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="serviceid" value={id} />
                <input type="hidden" name="back" value={back} />
                <input type="hidden" name="op" value="create" />
                <ConfirmSubmit label="Create on server" message={`Run ModuleCreate for service #${id}?`} />
              </form>
              <form action={serviceModuleAction} className="space-y-2">
                <input type="hidden" name="serviceid" value={id} />
                <input type="hidden" name="back" value={back} />
                <input type="hidden" name="op" value="suspend" />
                <input name="reason" placeholder="Suspension reason (optional)" className={field} />
                <ConfirmSubmit label="Suspend on server" message={`Run ModuleSuspend for service #${id}?`} />
              </form>
              <form action={serviceModuleAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="serviceid" value={id} />
                <input type="hidden" name="back" value={back} />
                <input type="hidden" name="op" value="unsuspend" />
                <ConfirmSubmit label="Unsuspend on server" message={`Run ModuleUnsuspend for service #${id}?`} />
              </form>
              <form action={serviceModuleAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="serviceid" value={id} />
                <input type="hidden" name="back" value={back} />
                <input type="hidden" name="op" value="changepackage" />
                <ConfirmSubmit label="Run Change Package" message={`Run ModuleChangePackage for service #${id}?`} />
              </form>
              <form action={serviceModuleAction} className="space-y-2">
                <input type="hidden" name="serviceid" value={id} />
                <input type="hidden" name="back" value={back} />
                <input type="hidden" name="op" value="changepw" />
                <input name="password" type="text" placeholder="New password (8+ characters)" className={field} />
                <ConfirmSubmit label="Change password on server" message={`Change the server password for service #${id}?`} />
              </form>
              <form action={serviceModuleAction} className="space-y-2">
                <input type="hidden" name="serviceid" value={id} />
                <input type="hidden" name="back" value={back} />
                <input type="hidden" name="op" value="custom" />
                <input name="func_name" placeholder="Custom module function name" className={field} />
                <ConfirmSubmit label="Run custom function" message={`Run a custom module function for service #${id}?`} />
              </form>
              <form action={serviceModuleAction} className="rounded-xl border border-bad/30 bg-bad/5 p-3">
                <input type="hidden" name="serviceid" value={id} />
                <input type="hidden" name="back" value={back} />
                <input type="hidden" name="op" value="terminate" />
                <p className="mb-2 text-xs text-ink-dim">Terminate destroys the account on the server.</p>
                <ConfirmSubmit
                  label="Terminate on server"
                  message={`TERMINATE service #${id} (${sv.name}${sv.domain ? ` · ${sv.domain}` : ""}) on the server? This cannot be undone.`}
                  className="rounded-lg border border-bad/40 px-3 py-1.5 text-xs font-semibold text-bad transition hover:bg-bad/10"
                />
              </form>
            </div>
          </Card>

          <details className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
            <summary className="cursor-pointer font-semibold text-heading">Upgrade / change product</summary>
            <form action={upgradeServiceAction} className="mt-4 space-y-3">
              <input type="hidden" name="serviceid" value={id} />
              <input type="hidden" name="back" value={back} />
              {prodRes.error ? <Notice tone="warn">{prodRes.error}</Notice> : null}
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">New product</span>
                {products.length ? (
                  <select name="newproductid" required defaultValue={String(sv.pid)} className={field}>
                    {products.map((p) => <option key={p.pid} value={p.pid}>{p.name} (#{p.pid} · group {p.gid})</option>)}
                  </select>
                ) : (
                  <input name="newproductid" required inputMode="numeric" placeholder="Product ID (PID)" className={field} />
                )}
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">New billing cycle</span>
                <select name="newproductbillingcycle" defaultValue={UPGRADE_CYCLES.includes(upgradeCycle) ? upgradeCycle : "monthly"} className={field}>
                  {UPGRADE_CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Payment method *</span>
                <select name="paymentmethod" required defaultValue={defaultMethod} className={field}>
                  {!defaultMethod ? <option value="">— choose gateway —</option> : null}
                  {methods.map((m) => <option key={m.module} value={m.module}>{m.name}</option>)}
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Promo code (optional)</span>
                <input name="promocode" className={field} />
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="calconly" className="h-4 w-4 accent-[var(--brand-primary)]" />
                Only calculate the price (creates nothing)
              </label>
              <ConfirmSubmit label="Run upgrade" message="Run the WHMCS product upgrade for this service? If 'Only calculate' is unticked, WHMCS may create an upgrade order and invoice." />
            </form>
          </details>
        </div>
      </div>
    </div>
  );
}
