import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { getRawCatalog } from "@/lib/catalog";
import { getContent, getLeads } from "@/lib/content";
import { missingWhmcsPermissions, WHMCS_URL, whmcsConfigured } from "@/lib/whmcs";
import { zinipayConfigured } from "@/lib/zinipay";
import { listPayments } from "@/lib/payments";
import { virtualizorCheck, virtualizorConfigured, virtualizorPanelUrl } from "@/lib/virtualizor";
import { clearErrorsAction, saveVisiblePlansAction, syncNowAction } from "../actions";
import { recentErrors } from "@/lib/error-log";
import { SERVICES } from "@/lib/services";
import { seedGroupMap } from "@/lib/seed-catalog";
import { Card, Notice, PageHead, Status } from "../ui";

const dhaka = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });

export default async function Dashboard() {
  // the layout's check runs in parallel with this page, so check here before loading any data
  await requireAdmin();
  const [catalog, leads, payments, missing] = await Promise.all([getRawCatalog(), getLeads(), listPayments(200), missingWhmcsPermissions()]);
  const [vz, errors, content] = await Promise.all([virtualizorCheck(), recentErrors(15), getContent()]);
  const hidden = new Set(content.hiddenPids ?? []);
  const live = catalog.source === "whmcs";
  const week = Date.now() - 7 * 864e5;
  const newLeads = leads.filter((l) => Date.parse(l.at) > week).length;
  const paidWeek = payments.filter((p) => p.status === "paid" && p.paidAt && Date.parse(p.paidAt) > week);
  const takenWeek = paidWeek.reduce((n, p) => n + p.amount, 0);
  const counts = new Map<number, number>();
  for (const p of catalog.products) counts.set(p.gid, (counts.get(p.gid) ?? 0) + 1);
  const groups = [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([gid, count]) => [gid, count, SERVICES.find((s) => (seedGroupMap[s.slug] ?? []).includes(gid))?.title] as const);

  const stats = [
    ["Products on the site", String(catalog.products.length), live ? "Live from WHMCS" : catalog.products.length ? "Sample prices" : "Waiting for WHMCS"],
    ["Payments, 7 days", String(paidWeek.length), `৳${takenWeek.toLocaleString("en-US")} received`],
    ["New leads, 7 days", String(newLeads), `${leads.length} in total`],
  ] as const;

  return (
    <div className="max-w-6xl space-y-8">
      <PageHead title="Dashboard" sub="Website content lives here. Customers, orders, services and invoices stay in WHMCS and are created over its API." />

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(([k, v, s]) => (
          <div key={k} className="rounded-2xl border border-white/10 bg-surface p-5">
            <p className="text-xs font-semibold tracking-wider text-ink-dim uppercase">{k}</p>
            <p className="mt-2 text-3xl font-extrabold text-heading">{v}</p>
            <p className="mt-1 text-xs text-ink-dim">{s}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="WHMCS connection" sub={WHMCS_URL}>
          <div className="flex flex-wrap items-center gap-2">
            <Status ok={whmcsConfigured()} label={whmcsConfigured() ? "API credentials set" : "API credentials missing"} />
            <Status ok={live} label={live ? "Catalog synced" : catalog.products.length ? "Showing sample prices" : "No live catalog"} />
          </div>
          {live ? <p className="mt-3 text-xs text-ink-dim">Last sync {dhaka(catalog.fetchedAt)} (Dhaka). Prices refresh every minute.</p> : null}
          {catalog.error ? <div className="mt-4"><Notice tone="bad">Last sync failed: {catalog.error}</Notice></div> : null}
          {missing.length ? (
            <div className="mt-4">
              <Notice tone="bad">
                The WHMCS API role does not allow: <span className="font-mono">{missing.join(", ")}</span>. In WHMCS open System Settings, API Roles, edit the role used by this site and tick these actions. Until then the matching customer features show a friendly &quot;being set up&quot; message.
              </Notice>
            </div>
          ) : whmcsConfigured() ? (
            <p className="mt-3 text-xs text-good">All API actions the site needs are allowed.</p>
          ) : null}
          {!whmcsConfigured() ? (
            <div className="mt-4">
              <Notice tone="warn">
                Add WHMCS_IDENTIFIER and WHMCS_SECRET to the server environment and allow this server&apos;s IP in WHMCS (System Settings, API Credentials). Until then sign-ups and orders go to a local test store.
              </Notice>
            </div>
          ) : null}
          <form action={syncNowAction} className="mt-5">
            <button className="btn btn-primary !py-2 text-sm">Sync now</button>
          </form>
        </Card>

        <Card title="Online payments" sub="ZiniPay: bKash, Nagad, Rocket and cards">
          <Status ok={zinipayConfigured()} label={zinipayConfigured() ? "API key set (first payment confirms it works)" : "ZiniPay not set up"} />
          <p className="mt-3 text-sm text-ink-dim">
            Customers pay invoices on this site. Each payment is verified with ZiniPay and recorded on the WHMCS invoice, so WHMCS sets the service up as usual.
          </p>
          {!zinipayConfigured() ? (
            <div className="mt-4">
              <Notice tone="warn">Add ZINIPAY_API_KEY and APP_BASE_URL to the server environment to take payments.</Notice>
            </div>
          ) : null}
          <Link href="/admin/payments" className="mt-5 inline-block text-sm font-semibold text-accent hover:underline">View payments →</Link>
        </Card>
      </div>

      <Card
        title="Plans from WHMCS"
        sub="Names, prices and features are edited in WHMCS; the site picks up changes within about a minute, or press Sync now. Untick a plan to hide it from the website (WHMCS's own Hidden setting is not visible to the website)."
      >
        {groups.length ? (
          <form action={saveVisiblePlansAction}>
            <div className="space-y-2">
              {groups.map(([gid, count, page]) => (
                <details key={gid} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm">
                  <summary className="flex cursor-pointer items-center justify-between gap-3">
                    <span className="text-ink">
                      Group {gid} <span className="text-ink-dim">· {count} product{count === 1 ? "" : "s"}</span>
                      {catalog.products.some((p) => p.gid === gid && hidden.has(p.pid)) ? (
                        <span className="ml-2 text-xs text-warn">some hidden</span>
                      ) : null}
                    </span>
                    {page ? <span className="text-heading">{page}</span> : <span className="text-warn">Not on any page</span>}
                  </summary>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {catalog.products
                      .filter((p) => p.gid === gid)
                      .map((p) => (
                        <li key={p.pid}>
                          <input type="hidden" name="pid" value={p.pid} />
                          <label className="flex items-center gap-2 text-ink">
                            <input type="checkbox" name="show" value={p.pid} defaultChecked={!hidden.has(p.pid)} className="h-4 w-4 accent-blue-600" />
                            <span>
                              {p.name} <span className="text-xs text-ink-dim">#{p.pid}</span>
                              {p.hidden ? <span className="ml-1 text-xs text-warn">· Hidden in WHMCS, untick Hidden there too</span> : null}
                            </span>
                          </label>
                        </li>
                      ))}
                  </ul>
                </details>
              ))}
            </div>
            <button className="btn btn-ghost mt-4 !py-2 text-sm">Save shown plans</button>
          </form>
        ) : (
          <p className="text-sm text-ink-dim">No products loaded from WHMCS yet.</p>
        )}
        {groups.some(([, , page]) => !page) ? (
          <div className="mt-4">
            <Notice tone="warn">Products in a group that is not on any page are not shown on the site. Ask your developer to add the group to the page map.</Notice>
          </div>
        ) : null}
      </Card>

      <Card title="VPS control (Virtualizor)" sub={virtualizorPanelUrl() ?? "Not set up"}>
        <Status ok={vz.ok} label={vz.ok ? "API connected (test call worked)" : virtualizorConfigured() ? "API not working" : "API key not set"} />
        {!vz.ok && virtualizorConfigured() ? (
          <div className="mt-4">
            <Notice tone="bad">
              Virtualizor answered: <span className="font-mono">{vz.error}</span>. Check VIRTUALIZOR_URL (admin port 4085), that the key and pass are from the same API pair, that this server&apos;s IP is allowed in Virtualizor&apos;s API settings, and VIRTUALIZOR_INSECURE_TLS=true if the panel uses a self-signed certificate.
            </Notice>
          </div>
        ) : null}
        <p className="mt-3 text-sm text-ink-dim">
          Customers can start, stop, restart and power off their own VPS from their account, and open the Virtualizor control panel. The VPS is matched through the &quot;vpsid&quot; custom field the WHMCS Virtualizor module fills in.
        </p>
        {!virtualizorConfigured() ? (
          <div className="mt-4">
            <Notice tone="warn">Add VIRTUALIZOR_URL, VIRTUALIZOR_API_KEY and VIRTUALIZOR_API_PASS to the server environment. Until then customers see &quot;controls are being set up&quot;.</Notice>
          </div>
        ) : null}
      </Card>

      <Card title="Recent customer errors" sub="Sign-ups, logins, orders, tickets and payments that failed, with the technical reason. Send these to your developer.">
        {errors.length === 0 ? (
          <p className="text-sm text-good">No errors recorded.</p>
        ) : (
          <>
            <ul className="divide-y divide-white/10 text-sm">
              {errors.map((e, i) => (
                <li key={i} className="py-3 first:pt-0">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-heading">{e.where}</span>
                    <time className="text-xs text-ink-dim">{dhaka(e.at)}</time>
                  </p>
                  <p className="mt-1 text-ink-dim">Customer saw: {e.shown}</p>
                  <p className="mt-1 font-mono text-xs break-words text-bad">{e.reason}</p>
                </li>
              ))}
            </ul>
            <form action={clearErrorsAction} className="mt-4">
              <button className="text-xs text-ink-dim hover:text-heading">Clear list</button>
            </form>
          </>
        )}
      </Card>

      <Card title="Latest messages">
        {leads.length === 0 ? (
          <p className="text-sm text-ink-dim">No messages yet.</p>
        ) : (
          <ul className="divide-y divide-white/10">
            {leads.slice(0, 5).map((l) => (
              <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 first:pt-0 last:pb-0">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-heading">{l.subject}</span>
                  <span className="block text-xs text-ink-dim">{l.name}</span>
                </span>
                <time className="text-xs text-ink-dim">{dhaka(l.at)}</time>
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/leads" className="mt-4 inline-block text-sm font-semibold text-accent hover:underline">All leads →</Link>
      </Card>
    </div>
  );
}
