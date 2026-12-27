import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import {
  adminCredentialSource,
  adminWhmcsConfigured,
  attempt,
  getActivity,
  getStats,
  groupMissingPermissions,
  listInvoices,
  listOrders,
  listTickets,
  missingAdminPermissions,
  WHMCS_URL,
} from "@/lib/admin-whmcs";
import { Card, Notice, PageHead, Status } from "../../ui";
import { ClientLink, ErrorNotice, Flash, StatusPill, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, one, type SP } from "../../whmcs-ui";

export const dynamic = "force-dynamic";

const dhaka = (v: string) => {
  if (!v || v.startsWith("0000-00-00")) return "—";
  const d = new Date(v.replace(" ", "T") + "+06:00");
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });
};

/** Permission probes are slow (dozens of WHMCS calls on first load); they stream in below the stats. */
async function AdminPermissions({ source }: { source: string }) {
  const permsRes = await attempt(() => missingAdminPermissions());
  if (permsRes.error) return <ErrorNotice error={permsRes.error} />;
  const missingGroups = groupMissingPermissions(permsRes.data ?? []);
  if (!missingGroups.length) return <Notice tone="good">All WHMCS API actions used by the admin pages are allowed for this credential.</Notice>;
  return (
    <Card
      title="WHMCS API permissions to enable"
      sub={`The API role behind this site's credential is missing some actions the admin pages use. In WHMCS open System Settings → API Roles and tick these for the role used by ${source === "admin" ? "WHMCS_ADMIN_*" : "this site's credential"}.`}
    >
      <div className="space-y-3">
        {missingGroups.map((g) => (
          <div key={g.group}>
            <p className="text-xs font-semibold tracking-wide text-ink-dim uppercase">{g.group}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {g.actions.map((a) => (
                <span key={a} className="rounded-lg border border-warn/40 bg-warn/10 px-2 py-0.5 font-mono text-xs text-warn">
                  {a}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-ink-dim">
        Customer-facing pages keep working with their existing permissions. A missing permission only disables the matching admin action above.
      </p>
    </Card>
  );
}

const STAT_LABELS: [string, string][] = [
  ["income_today", "Income today"],
  ["income_thismonth", "Income this month"],
  ["income_thisyear", "Income this year"],
  ["income_alltime", "Income all time"],
];

const COUNT_LABELS: [string, string, string][] = [
  ["orders_pending", "Pending orders", "/admin/orders?status=Pending"],
  ["tickets_allactive", "Active tickets", "/admin/tickets?status=All+Active+Tickets"],
  ["tickets_awaitingreply", "Awaiting reply", "/admin/tickets?status=Awaiting+Reply"],
  ["cancellations_pending", "Pending cancellations", "/admin/services"],
  ["todoitems_due", "To-do items due", "/admin/whmcs"],
  ["staff_online", "Staff online", "/admin/system"],
];

export default async function WhmcsOverview({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;

  if (!adminWhmcsConfigured()) {
    return (
      <div className="max-w-5xl space-y-6">
        <PageHead title="WHMCS control" sub="Manage clients, orders, invoices, services, domains, tickets and products without opening the WHMCS admin area." />
        <Flash ok={one(sp.ok)} err={one(sp.err)} />
        <Notice tone="warn">
          WHMCS API credentials are not configured on this server. Add <span className="font-mono">WHMCS_IDENTIFIER</span> and{" "}
          <span className="font-mono">WHMCS_SECRET</span> (or a dedicated <span className="font-mono">WHMCS_ADMIN_IDENTIFIER</span> /{" "}
          <span className="font-mono">WHMCS_ADMIN_SECRET</span> pair) to the server environment. See{" "}
          <span className="font-mono">docs/WHMCS-ADMIN-CONTROL.md</span>.
        </Notice>
      </div>
    );
  }

  const [statsRes, pendingRes, unpaidRes, ticketsRes, activityRes] = await Promise.all([
    attempt(() => getStats()),
    attempt(() => listOrders({ status: "Pending", perPage: 6 })),
    attempt(() => listInvoices({ status: "Unpaid", perPage: 6 })),
    attempt(() => listTickets({ status: "All Active Tickets", perPage: 6 })),
    attempt(() => getActivity({ perPage: 8 })),
  ]);
  const stats = statsRes.data;
  const source = adminCredentialSource();

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead title="WHMCS control" sub="Everything in WHMCS, available here. Changes are written straight to WHMCS over its API and are visible in both places.">
        <div className="flex flex-wrap items-center gap-2">
          <Status ok={true} label={`API: ${source === "admin" ? "admin credential" : "storefront credential"}`} />
          <Link href="/admin/whmcs" className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">
            Refresh
          </Link>
        </div>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STAT_LABELS.map(([key, label]) => (
          <div key={key} className="rounded-2xl border border-white/10 bg-surface p-4">
            <p className="text-xs font-semibold tracking-wider text-ink-dim uppercase">{label}</p>
            <p className="mt-2 text-xl font-extrabold break-words text-heading">{stats ? String(stats[key] ?? "—") : "—"}</p>
          </div>
        ))}
      </div>
      {statsRes.error ? <ErrorNotice error={statsRes.error} /> : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {COUNT_LABELS.map(([key, label, href]) => (
          <Link key={key} href={href} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface p-4 transition hover:border-primary/40">
            <span className="text-sm text-ink">{label}</span>
            <span className="text-lg font-extrabold text-heading">{stats ? String(stats[key] ?? "0") : "—"}</span>
          </Link>
        ))}
      </div>

      <Card title="Quick actions">
        <div className="flex flex-wrap gap-2">
          {[
            ["/admin/clients/new", "New client"],
            ["/admin/orders/new", "New order"],
            ["/admin/invoices/new", "New invoice"],
            ["/admin/tickets/new", "Open ticket"],
            ["/admin/products#add-product", "Add product"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="btn btn-primary !px-4 !py-2 text-sm">
              {label}
            </Link>
          ))}
        </div>
      </Card>

      <Suspense
        fallback={
          <Card title="WHMCS API permissions">
            <p className="text-sm text-ink-dim">Checking WHMCS API permissions…</p>
          </Card>
        }
      >
        <AdminPermissions source={source} />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Pending orders" sub="Waiting for acceptance or payment">
          {pendingRes.error ? (
            <ErrorNotice error={pendingRes.error} />
          ) : (
            <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
              <table className={TABLE}>
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>Order</th>
                    <th className={TH}>Client</th>
                    <th className={TH}>Total</th>
                    <th className={TH}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {(pendingRes.data?.rows ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-sm text-ink-dim">No pending orders.</td>
                    </tr>
                  ) : null}
                  {(pendingRes.data?.rows ?? []).map((o) => (
                    <tr key={o.id} className={TR}>
                      <td className={TD}><Link href={`/admin/orders/${o.id}`} className="font-mono text-accent hover:underline">#{o.id}</Link></td>
                      <td className={TD}><ClientLink id={o.userid} name={o.clientName} /></td>
                      <td className={`${TD} font-mono`}>{o.currencyPrefix}{o.amount.toFixed(2)}</td>
                      <td className={`${TD} text-xs text-ink-dim`}>{dhaka(o.date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Link href="/admin/orders?status=Pending" className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">All pending orders →</Link>
        </Card>

        <Card title="Unpaid invoices">
          {unpaidRes.error ? (
            <ErrorNotice error={unpaidRes.error} />
          ) : (
            <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
              <table className={TABLE}>
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>Invoice</th>
                    <th className={TH}>Client</th>
                    <th className={TH}>Total</th>
                    <th className={TH}>Due</th>
                  </tr>
                </thead>
                <tbody>
                  {(unpaidRes.data?.rows ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-4 text-center text-sm text-ink-dim">No unpaid invoices.</td>
                    </tr>
                  ) : null}
                  {(unpaidRes.data?.rows ?? []).map((i) => (
                    <tr key={i.id} className={TR}>
                      <td className={TD}><Link href={`/admin/invoices/${i.id}`} className="font-mono text-accent hover:underline">#{i.invoicenum || i.id}</Link></td>
                      <td className={TD}><ClientLink id={i.userid} name={i.clientName} /></td>
                      <td className={`${TD} font-mono`}>{i.currencyPrefix}{i.total.toFixed(2)}</td>
                      <td className={`${TD} text-xs text-ink-dim`}>{i.duedate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Link href="/admin/invoices?status=Unpaid" className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">All unpaid invoices →</Link>
        </Card>

        <Card title="Active tickets">
          {ticketsRes.error ? (
            <ErrorNotice error={ticketsRes.error} />
          ) : (
            <div className={`${TABLE_WRAP} border-0 bg-transparent`}>
              <table className={TABLE}>
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>Ticket</th>
                    <th className={TH}>Subject</th>
                    <th className={TH}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(ticketsRes.data?.rows ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={3} className="p-4 text-center text-sm text-ink-dim">No active tickets.</td>
                    </tr>
                  ) : null}
                  {(ticketsRes.data?.rows ?? []).map((t) => (
                    <tr key={t.id} className={TR}>
                      <td className={TD}><Link href={`/admin/tickets/${t.id}`} className="font-mono text-accent hover:underline">#{t.tid || t.id}</Link></td>
                      <td className={`${TD} max-w-[220px] truncate`}>{t.subject}</td>
                      <td className={TD}><StatusPill status={t.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Link href="/admin/tickets" className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">All tickets →</Link>
        </Card>

        <Card title="Recent WHMCS activity" sub={`${WHMCS_URL} activity log`}>
          {activityRes.error ? (
            <ErrorNotice error={activityRes.error} />
          ) : (activityRes.data?.rows ?? []).length === 0 ? (
            <p className="text-sm text-ink-dim">No activity recorded yet.</p>
          ) : (
            <ul className="divide-y divide-white/5 text-sm">
              {(activityRes.data?.rows ?? []).map((a) => (
                <li key={a.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-ink">{a.description}</p>
                  <p className="mt-0.5 text-xs text-ink-dim">
                    {a.user || "system"} · {dhaka(a.date)}
                    {a.clientId ? (
                      <>
                        {" · "}
                        <Link href={`/admin/clients/${a.clientId}`} className="text-accent hover:underline">client #{a.clientId}</Link>
                      </>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/system" className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">System & full activity log →</Link>
        </Card>
      </div>
    </div>
  );
}
