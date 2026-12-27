import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import {
  adminCurrencies,
  adminPaymentMethods,
  attempt,
  clientGroups,
  getClientDetails,
  getCredits,
  listDomains,
  listInvoices,
  listOrders,
  listServices,
  listTickets,
} from "@/lib/admin-whmcs";
import { Card, Field, PageHead, field } from "../../../ui";
import { BackLink, Detail, Empty, ErrorNotice, Flash, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, one, type SP } from "../../../whmcs-ui";
import { ConfirmSubmit } from "../../../ConfirmSubmit";
import {
  addClientNoteAction,
  addCreditAction,
  closeClientAction,
  deleteClientAction,
  impersonateClientAction,
  resetClientPasswordAction,
  updateClientAction,
} from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

const money = (prefix: string, n: number) => `${prefix}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function ClientDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await requireAdmin();
  const [{ id: rawId }, sp] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const back = `/admin/clients/${id}`;
  // every fetch only needs the client id, so run them all at once (faster first load)
  const [clientRes, svcRes, domRes, invRes, ordRes, tikRes, credRes, curRes, grpRes, pmRes] = await Promise.all([
    attempt(() => getClientDetails(id)),
    attempt(() => listServices({ clientId: id, perPage: 50 })),
    attempt(() => listDomains({ clientId: id, perPage: 50 })),
    attempt(() => listInvoices({ userId: id, perPage: 15 })),
    attempt(() => listOrders({ userId: id, perPage: 15 })),
    attempt(() => listTickets({ clientId: id, perPage: 15 })),
    attempt(() => getCredits(id)),
    attempt(() => adminCurrencies()),
    attempt(() => clientGroups()),
    attempt(() => adminPaymentMethods()),
  ]);
  if (clientRes.error) {
    return (
      <div className="max-w-4xl space-y-6">
        <BackLink href="/admin/clients">Clients</BackLink>
        <PageHead title={`Client #${id}`} />
        <Flash ok={one(sp.ok)} err={one(sp.err)} />
        <ErrorNotice error={clientRes.error} />
      </div>
    );
  }
  if (!clientRes.data) notFound();
  const c = clientRes.data;
  const currencies = curRes.data ?? [];
  const prefix = currencies.find((x) => x.code === c.currencyCode || x.id === c.currencyId)?.prefix ?? "";
  const groups = grpRes.data ?? [];
  const methods = pmRes.data ?? [];
  const services = svcRes.data?.rows ?? [];
  const domains = domRes.data?.rows ?? [];
  const invoices = invRes.data?.rows ?? [];
  const orders = ordRes.data?.rows ?? [];
  const tickets = tikRes.data?.rows ?? [];
  const credits = credRes.data ?? [];
  const st = c.stats;

  return (
    <div className="max-w-6xl space-y-6">
      <BackLink href="/admin/clients">Clients</BackLink>
      <PageHead title={`${c.fullname || `Client #${c.id}`}`} sub={`Client #${c.id} · ${c.email}`}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={c.status} />
          <form action={impersonateClientAction}>
            <input type="hidden" name="clientid" value={id} />
            <input type="hidden" name="back" value={back} />
            <ConfirmSubmit
              label="Log in as client"
              message={`Log in to the customer portal as ${c.fullname || c.email}? You can return to admin from the banner at the top.`}
              className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm"
            />
          </form>
          <Link href={`/admin/invoices/new?userid=${id}`} className="btn btn-primary !px-4 !py-2 text-sm">New invoice</Link>
          <Link href={`/admin/orders/new?userid=${id}`} className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">New order</Link>
          <Link href={`/admin/tickets/new?clientid=${id}`} className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Open ticket</Link>
        </div>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-surface p-4">
          <p className="text-xs font-semibold tracking-wider text-ink-dim uppercase">Credit balance</p>
          <p className="mt-2 text-xl font-extrabold text-heading">{money(prefix, c.credit)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-surface p-4">
          <p className="text-xs font-semibold tracking-wider text-ink-dim uppercase">Active services</p>
          <p className="mt-2 text-xl font-extrabold text-heading">{String(st.productsnumactive ?? services.filter((s) => s.status === "Active").length)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-surface p-4">
          <p className="text-xs font-semibold tracking-wider text-ink-dim uppercase">Domains</p>
          <p className="mt-2 text-xl font-extrabold text-heading">{String(st.numdomains ?? domains.length)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-surface p-4">
          <p className="text-xs font-semibold tracking-wider text-ink-dim uppercase">Due invoices</p>
          <p className="mt-2 text-xl font-extrabold text-heading">{String(st.numdueinvoices ?? "—")}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card title="Client details">
            <dl className="divide-y divide-white/5">
              <Detail label="Email"><a href={`mailto:${c.email}`} className="text-accent hover:underline">{c.email}</a></Detail>
              <Detail label="Company">{c.company || "—"}</Detail>
              <Detail label="Phone">{c.phone || "—"}</Detail>
              <Detail label="Address">{[c.address1, c.address2, [c.city, c.state, c.postcode].filter(Boolean).join(", "), c.countryName || c.country].filter(Boolean).join(", ") || "—"}</Detail>
              <Detail label="Tax ID">{c.taxId || "—"}</Detail>
              <Detail label="Currency">{c.currencyCode || "—"}</Detail>
              <Detail label="Group">{groups.find((g) => g.id === c.groupId)?.name ?? (c.groupId ? `#${c.groupId}` : "None")}</Detail>
              <Detail label="Default gateway">{methods.find((m) => m.module === c.paymentMethod)?.name ?? (c.paymentMethod || "—")}</Detail>
              <Detail label="Language">{c.language || "—"}</Detail>
              <Detail label="Admin notes">{c.notes || "—"}</Detail>
              <Detail label="Users">
                {c.users.length === 0 ? "—" : (
                  <ul className="space-y-1">
                    {c.users.map((u) => (
                      <li key={u.id}>{u.name} <span className="text-ink-dim">({u.email})</span>{u.owner ? <span className="ml-1.5 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-accent">Owner</span> : null}</li>
                    ))}
                  </ul>
                )}
              </Detail>
              {c.lastLogin ? <Detail label="Last login">{c.lastLogin.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}</Detail> : null}
            </dl>
          </Card>

          <Card title="Services" sub={`${svcRes.data?.total ?? services.length} in WHMCS`}>
            {svcRes.error ? <ErrorNotice error={svcRes.error} /> : (
              <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
                <table className={`${TABLE} min-w-[640px]`}>
                  <thead className={THEAD}>
                    <tr><th className={TH}>ID</th><th className={TH}>Product</th><th className={TH}>Domain</th><th className={TH}>Status</th><th className={TH}>Next due</th></tr>
                  </thead>
                  <tbody>
                    {services.length === 0 ? <Empty colSpan={5}>No services.</Empty> : null}
                    {services.map((s) => (
                      <tr key={s.id} className={TR}>
                        <td className={`${TD} font-mono text-xs`}><Link href={`/admin/services/${s.id}`} className="text-accent hover:underline">#{s.id}</Link></td>
                        <td className={TD}>{s.name}<span className="block text-xs text-ink-dim">{s.groupname}</span></td>
                        <td className={`${TD} text-xs text-ink-dim`}>{s.domain || "—"}</td>
                        <td className={TD}><StatusPill status={s.status} /></td>
                        <td className={`${TD} text-xs text-ink-dim`}>{s.nextduedate || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Domains" sub={`${domRes.data?.total ?? domains.length} in WHMCS`}>
            {domRes.error ? <ErrorNotice error={domRes.error} /> : (
              <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
                <table className={`${TABLE} min-w-[600px]`}>
                  <thead className={THEAD}>
                    <tr><th className={TH}>ID</th><th className={TH}>Domain</th><th className={TH}>Registrar</th><th className={TH}>Status</th><th className={TH}>Expires</th></tr>
                  </thead>
                  <tbody>
                    {domains.length === 0 ? <Empty colSpan={5}>No domains.</Empty> : null}
                    {domains.map((d) => (
                      <tr key={d.id} className={TR}>
                        <td className={`${TD} font-mono text-xs`}><Link href={`/admin/domains/${d.id}`} className="text-accent hover:underline">#{d.id}</Link></td>
                        <td className={`${TD} font-medium`}><Link href={`/admin/domains/${d.id}`} className="text-heading hover:text-accent">{d.domainname}</Link></td>
                        <td className={`${TD} text-xs text-ink-dim`}>{d.registrar || "—"}</td>
                        <td className={TD}><StatusPill status={d.status} /></td>
                        <td className={`${TD} text-xs text-ink-dim`}>{d.expirydate || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Invoices" sub={`${invRes.data?.total ?? invoices.length} in WHMCS`}>
            {invRes.error ? <ErrorNotice error={invRes.error} /> : (
              <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
                <table className={`${TABLE} min-w-[560px]`}>
                  <thead className={THEAD}>
                    <tr><th className={TH}>Invoice</th><th className={TH}>Date</th><th className={TH}>Due</th><th className={TH}>Total</th><th className={TH}>Status</th></tr>
                  </thead>
                  <tbody>
                    {invoices.length === 0 ? <Empty colSpan={5}>No invoices.</Empty> : null}
                    {invoices.map((i) => (
                      <tr key={i.id} className={TR}>
                        <td className={`${TD} font-mono text-xs`}><Link href={`/admin/invoices/${i.id}`} className="text-accent hover:underline">#{i.invoicenum || i.id}</Link></td>
                        <td className={`${TD} text-xs text-ink-dim`}>{i.date || "—"}</td>
                        <td className={`${TD} text-xs text-ink-dim`}>{i.duedate || "—"}</td>
                        <td className={`${TD} font-mono`}>{money(i.currencyPrefix || prefix, i.total)}</td>
                        <td className={TD}><StatusPill status={i.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Link href={`/admin/invoices?userid=${id}`} className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">All invoices →</Link>
          </Card>

          <Card title="Orders">
            {ordRes.error ? <ErrorNotice error={ordRes.error} /> : (
              <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
                <table className={`${TABLE} min-w-[520px]`}>
                  <thead className={THEAD}>
                    <tr><th className={TH}>Order</th><th className={TH}>Date</th><th className={TH}>Total</th><th className={TH}>Status</th></tr>
                  </thead>
                  <tbody>
                    {orders.length === 0 ? <Empty colSpan={4}>No orders.</Empty> : null}
                    {orders.map((o) => (
                      <tr key={o.id} className={TR}>
                        <td className={`${TD} font-mono text-xs`}><Link href={`/admin/orders/${o.id}`} className="text-accent hover:underline">#{o.id}</Link></td>
                        <td className={`${TD} text-xs text-ink-dim`}>{o.date || "—"}</td>
                        <td className={`${TD} font-mono`}>{money(o.currencyPrefix || prefix, o.amount)}</td>
                        <td className={TD}><StatusPill status={o.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Tickets">
            {tikRes.error ? <ErrorNotice error={tikRes.error} /> : (
              <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
                <table className={`${TABLE} min-w-[520px]`}>
                  <thead className={THEAD}>
                    <tr><th className={TH}>Ticket</th><th className={TH}>Subject</th><th className={TH}>Status</th><th className={TH}>Last reply</th></tr>
                  </thead>
                  <tbody>
                    {tickets.length === 0 ? <Empty colSpan={4}>No tickets.</Empty> : null}
                    {tickets.map((t) => (
                      <tr key={t.id} className={TR}>
                        <td className={`${TD} font-mono text-xs`}><Link href={`/admin/tickets/${t.id}`} className="text-accent hover:underline">#{t.tid || t.id}</Link></td>
                        <td className={`${TD} max-w-[240px] truncate`}>{t.subject}</td>
                        <td className={TD}><StatusPill status={t.status} /></td>
                        <td className={`${TD} text-xs text-ink-dim`}>{t.lastreply || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Add credit">
            <form action={addCreditAction} className="space-y-3">
              <input type="hidden" name="clientid" value={id} />
              <input type="hidden" name="back" value={back} />
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Amount</span>
                  <input name="amount" inputMode="decimal" required placeholder="100.00" className={field} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Type</span>
                  <select name="type" className={field}>
                    <option value="add">Add credit</option>
                    <option value="remove">Remove credit</option>
                  </select>
                </label>
              </div>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Reason / description</span>
                <input name="description" required className={field} />
              </label>
              <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Apply credit change</button>
            </form>
            {credRes.error ? <div className="mt-3"><ErrorNotice error={credRes.error} /></div> : null}
            {credits.length ? (
              <ul className="mt-4 divide-y divide-white/5 text-sm">
                {credits.slice(0, 8).map((cr) => (
                  <li key={cr.id} className="flex items-start justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block text-ink">{cr.description}</span>
                      <span className="text-xs text-ink-dim">{cr.date}</span>
                    </span>
                    <span className={`font-mono text-xs ${cr.amount < 0 ? "text-bad" : "text-good"}`}>{money(prefix, cr.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card title="Add a client note" sub="Shown in WHMCS under the client's notes.">
            <form action={addClientNoteAction} className="space-y-3">
              <input type="hidden" name="clientid" value={id} />
              <input type="hidden" name="back" value={back} />
              <textarea name="notes" required rows={3} placeholder="Internal note…" className={field} />
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="sticky" className="h-4 w-4 accent-[var(--brand-primary)]" />
                Sticky (shown on every client-area page in WHMCS)
              </label>
              <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Add note</button>
            </form>
          </Card>
        </div>
      </div>

      <details className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
        <summary className="cursor-pointer font-semibold text-heading">Edit client details</summary>
        <form action={updateClientAction} className="mt-5 space-y-5">
          <input type="hidden" name="clientid" value={id} />
          <input type="hidden" name="back" value={back} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">First name</span><input name="firstname" defaultValue={c.firstname} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Last name</span><input name="lastname" defaultValue={c.lastname} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Company</span><input name="companyname" defaultValue={c.company} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Email</span><input name="email" type="email" defaultValue={c.email} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Phone</span><input name="phonenumber" defaultValue={c.phone} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Tax ID</span><input name="tax_id" defaultValue={c.taxId} className={field} /></label>
            <label className="block text-sm sm:col-span-2"><span className="mb-1.5 block font-medium text-ink">Address line 1</span><input name="address1" defaultValue={c.address1} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Address line 2</span><input name="address2" defaultValue={c.address2} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">City</span><input name="city" defaultValue={c.city} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">State / Division</span><input name="state" defaultValue={c.state} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Postcode</span><input name="postcode" defaultValue={c.postcode} className={field} /></label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Country code</span><input name="country" defaultValue={c.country} maxLength={2} className={field} /></label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Status</span>
              <select name="status" defaultValue={c.status} className={field}>
                {["Active", "Inactive", "Closed"].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Currency</span>
              <select name="currency" defaultValue={String(c.currencyId || "")} className={field}>
                {currencies.map((x) => <option key={x.id} value={x.id}>{x.code}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Client group</span>
              <select name="groupid" defaultValue={String(c.groupId || 0)} className={field}>
                <option value="0">None</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Default payment method</span>
              <select name="paymentmethod" defaultValue={c.paymentMethod} className={field}>
                <option value="">— none —</option>
                {methods.map((m) => <option key={m.module} value={m.module}>{m.name}</option>)}
              </select>
            </label>
            <label className="block text-sm"><span className="mb-1.5 block font-medium text-ink">Language</span><input name="language" defaultValue={c.language || "english"} className={field} /></label>
          </div>
          <Field name="notes" label="Admin notes" value={c.notes} area rows={3} />
          <div className="flex justify-end"><button className="btn btn-primary !px-6 !py-2.5 text-sm">Save client</button></div>
        </form>
      </details>

      <details className="rounded-2xl border border-bad/25 bg-surface p-5 sm:p-6">
        <summary className="cursor-pointer font-semibold text-bad">Account actions & danger zone</summary>
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <form action={resetClientPasswordAction} className="rounded-2xl border border-white/10 bg-page/40 p-4">
            <input type="hidden" name="clientid" value={id} />
            <input type="hidden" name="email" value={c.email} />
            <input type="hidden" name="back" value={back} />
            <p className="text-sm font-semibold text-heading">Password reset</p>
            <p className="mt-1 text-xs text-ink-dim">Emails {c.email} a WHMCS password reset link.</p>
            <div className="mt-3"><ConfirmSubmit label="Send reset email" message={`Send a password reset email to ${c.email}?`} /></div>
          </form>
          <form action={closeClientAction} className="rounded-2xl border border-white/10 bg-page/40 p-4">
            <input type="hidden" name="clientid" value={id} />
            <input type="hidden" name="back" value={back} />
            <p className="text-sm font-semibold text-heading">Close client</p>
            <p className="mt-1 text-xs text-ink-dim">Sets the client status to Closed in WHMCS. Their data stays intact.</p>
            <div className="mt-3"><ConfirmSubmit label="Close client" message={`Close client #${id}? They will no longer be able to place new orders.`} /></div>
          </form>
          <form action={deleteClientAction} className="rounded-2xl border border-bad/30 bg-bad/5 p-4">
            <input type="hidden" name="clientid" value={id} />
            <input type="hidden" name="back" value={back} />
            <p className="text-sm font-semibold text-bad">Delete client</p>
            <p className="mt-1 text-xs text-ink-dim">Permanently removes the client and their data from WHMCS. This cannot be undone.</p>
            <label className="mt-2 flex items-center gap-2 text-xs text-ink"><input type="checkbox" name="deleteusers" className="h-4 w-4 accent-[var(--bad)]" /> Also delete their login user</label>
            <label className="mt-1.5 flex items-center gap-2 text-xs text-ink"><input type="checkbox" name="deletetransactions" className="h-4 w-4 accent-[var(--bad)]" /> Also delete their transactions</label>
            <div className="mt-3">
              <ConfirmSubmit label="Delete client permanently" message={`PERMANENTLY delete client #${id} (${c.email}) and all their WHMCS data? This cannot be undone.`} className="rounded-lg border border-bad/40 px-3 py-1.5 text-xs font-semibold text-bad transition hover:bg-bad/10" />
            </div>
          </form>
        </div>
      </details>
    </div>
  );
}
