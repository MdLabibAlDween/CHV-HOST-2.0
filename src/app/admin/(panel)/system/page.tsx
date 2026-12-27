import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import {
  adminCredentialSource,
  adminWhmcsConfigured,
  attempt,
  getActivity,
  getAdminDetails,
  getAutomationLog,
  getHealthStatus,
  getServers,
  getStaffOnline,
  getWhmcsVersion,
  groupMissingPermissions,
  missingAdminPermissions,
  WHMCS_URL,
} from "@/lib/admin-whmcs";
import { Card, Notice, PageHead, Status } from "../../ui";
import { ClientLink, Detail, Empty, ErrorNotice, Flash, Pager, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, one, pageNo, type SP } from "../../whmcs-ui";

export const dynamic = "force-dynamic";

function Value({ v }: { v: unknown }) {
  if (v === null || v === undefined || v === "") return <>—</>;
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return <>{String(v)}</>;
  const text = JSON.stringify(v, null, 2);
  return <pre className="max-h-64 overflow-auto rounded-lg bg-page/60 p-2 font-mono text-xs whitespace-pre-wrap">{text.slice(0, 3000)}</pre>;
}

/** Probe results stream in after the rest of the system page (dozens of WHMCS calls on first load). */
async function AdminPermissionsCard() {
  const permsRes = await attempt(() => missingAdminPermissions());
  if (permsRes.error) return <ErrorNotice error={permsRes.error} />;
  const missingGroups = groupMissingPermissions(permsRes.data ?? []);
  if (!missingGroups.length) return <Notice tone="good">All WHMCS API actions used by the admin pages are allowed.</Notice>;
  return (
    <div className="space-y-3">
      <Notice tone="warn">{missingGroups.reduce((n, g) => n + g.actions.length, 0)} action(s) still need to be ticked in WHMCS → System Settings → API Roles.</Notice>
      {missingGroups.map((g) => (
        <div key={g.group}>
          <p className="text-xs font-semibold tracking-wide text-ink-dim uppercase">{g.group}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {g.actions.map((a) => (
              <span key={a} className="rounded-lg border border-warn/40 bg-warn/10 px-2 py-0.5 font-mono text-xs text-warn">{a}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default async function SystemAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.description).trim();
  const page = pageNo(sp.page);

  if (!adminWhmcsConfigured()) {
    return (
      <div className="max-w-5xl space-y-6">
        <PageHead title="WHMCS system" />
        <Notice tone="warn">WHMCS API credentials are not configured on this server.</Notice>
      </div>
    );
  }

  const [healthRes, serversRes, versionRes, adminRes, staffRes, autoRes, activityRes] = await Promise.all([
    attempt(() => getHealthStatus()),
    attempt(() => getServers(true)),
    attempt(() => getWhmcsVersion()),
    attempt(() => getAdminDetails()),
    attempt(() => getStaffOnline()),
    attempt(() => getAutomationLog()),
    attempt(() => getActivity({ description: q || undefined, page, perPage: 30 })),
  ]);
  const source = adminCredentialSource();
  const health = healthRes.data ?? {};
  const servers = serversRes.data ?? [];
  const staff = staffRes.data ?? [];
  const activity = activityRes.data;
  const auto = autoRes.data ?? {};

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead title="WHMCS system" sub="Connection, health, servers, automation cron, staff and activity log — all read live from WHMCS." />

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Connection">
          <dl className="divide-y divide-white/5">
            <Detail label="WHMCS URL"><a href={WHMCS_URL} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">{WHMCS_URL}</a></Detail>
            <Detail label="Credential in use">{source === "admin" ? "Dedicated WHMCS_ADMIN_* credential" : "Storefront credential (WHMCS_IDENTIFIER / WHMCS_SECRET)"}</Detail>
            <Detail label="WHMCS version"><Status ok={Boolean(versionRes.data)} label={versionRes.error ? "unavailable" : versionRes.data || "unknown"} /></Detail>
            <Detail label="API admin">{adminRes.error ? adminRes.error : adminRes.data ? `${adminRes.data.name} (#${adminRes.data.id}) · ${adminRes.data.permissions.length} admin permissions` : "—"}</Detail>
          </dl>
          <p className="mt-3 text-xs text-ink-dim">
            For tighter security you can create a second WHMCS API credential + role with the full admin action list and put it in WHMCS_ADMIN_IDENTIFIER / WHMCS_ADMIN_SECRET. The admin pages use it automatically; the customer storefront keeps the smaller role.
          </p>
        </Card>

        <Card title="Admin API permissions" sub="Each action is tested with a harmless request (non-existent IDs). Cached for 10 minutes.">
          <Suspense fallback={<p className="text-sm text-ink-dim">Checking WHMCS API permissions…</p>}>
            <AdminPermissionsCard />
          </Suspense>
        </Card>
      </div>

      <Card title="WHMCS health status" sub="GetHealthStatus">
        {healthRes.error ? <ErrorNotice error={healthRes.error} /> : Object.keys(health).length === 0 ? (
          <p className="text-sm text-ink-dim">WHMCS returned no health details.</p>
        ) : (
          <dl className="divide-y divide-white/5">
            {Object.entries(health).map(([k, v]) => (
              <Detail key={k} label={k.replace(/_/g, " ")}><Value v={v} /></Detail>
            ))}
          </dl>
        )}
      </Card>

      <Card title="Servers" sub="GetServers with live status">
        {serversRes.error ? <ErrorNotice error={serversRes.error} /> : servers.length === 0 ? <p className="text-sm text-ink-dim">No servers returned.</p> : (
          <div className={TABLE_WRAP}>
            <table className={`${TABLE} min-w-[760px]`}>
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Server</th>
                  <th className={TH}>Hostname</th>
                  <th className={TH}>IP</th>
                  <th className={TH}>Module</th>
                  <th className={TH}>Active</th>
                  <th className={TH}>Services</th>
                  <th className={TH}>Status</th>
                </tr>
              </thead>
              <tbody>
                {servers.map((sv) => (
                  <tr key={sv.id} className={TR}>
                    <td className={TD}>{sv.name} <span className="font-mono text-xs text-ink-dim">#{sv.id}</span></td>
                    <td className={`${TD} font-mono text-xs`}>{sv.hostname || "—"}</td>
                    <td className={`${TD} font-mono text-xs`}>{sv.ipaddress || "—"}</td>
                    <td className={`${TD} text-xs text-ink-dim`}>{sv.module || "—"}</td>
                    <td className={TD}><Status ok={sv.active} label={sv.active ? "Active" : "Disabled"} /></td>
                    <td className={`${TD} font-mono text-xs`}>{sv.activeServices}{sv.maxAllowedServices ? ` / ${sv.maxAllowedServices}` : ""}</td>
                    <td className={`${TD} text-xs text-ink-dim`}>{sv.status || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Automation cron" sub="GetAutomationLog (today in WHMCS time)">
          {autoRes.error ? <ErrorNotice error={autoRes.error} /> : (
            <>
              <dl className="divide-y divide-white/5">
                <Detail label="Current WHMCS time">{String(auto.currentDatetime ?? "—")}</Detail>
                <Detail label="Last daily cron">{String(auto.lastDailyCronInvocationTime ?? "—")}</Detail>
                <Detail label="Statistics">{auto.statistics ? <Value v={auto.statistics} /> : "—"}</Detail>
              </dl>
              <p className="mt-3 text-xs text-ink-dim">If the last daily cron is more than a day old, WHMCS automation is not running — check the cron job on the WHMCS server.</p>
            </>
          )}
        </Card>

        <Card title="Staff online" sub="GetStaffOnline">
          {staffRes.error ? <ErrorNotice error={staffRes.error} /> : staff.length === 0 ? <p className="text-sm text-ink-dim">No staff currently online.</p> : (
            <ul className="divide-y divide-white/5 text-sm">
              {staff.map((st, i) => (
                <li key={`${st.username}-${i}`} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <span className="font-medium text-heading">{st.username}</span>
                  <span className="text-xs text-ink-dim">{st.ip || "—"} · last visit {st.lastVisit || "—"}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Activity log" sub="GetActivityLog — every admin, client and system event recorded by WHMCS">
        <form action="/admin/system" className="mb-4 flex flex-wrap items-center gap-2">
          <input name="description" defaultValue={q} placeholder="Search description…" className="w-full rounded-xl border border-white/10 bg-page/60 px-3.5 py-2.5 text-sm text-heading placeholder:text-ink-dim/60 transition focus:border-primary/60 focus:outline-none sm:w-72" aria-label="Search activity" />
          <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Search</button>
          {q ? <Link href="/admin/system" className="text-xs text-ink-dim hover:text-heading">Clear</Link> : null}
        </form>
        {activityRes.error ? <ErrorNotice error={activityRes.error} /> : activity ? (
          <>
            <div className={TABLE_WRAP}>
              <table className={`${TABLE} min-w-[780px]`}>
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>Date</th>
                    <th className={TH}>User</th>
                    <th className={TH}>Description</th>
                    <th className={TH}>Client</th>
                    <th className={TH}>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {activity.rows.length === 0 ? <Empty colSpan={5}>No activity entries matched.</Empty> : null}
                  {activity.rows.map((a) => (
                    <tr key={a.id} className={TR}>
                      <td className={`${TD} text-xs whitespace-nowrap text-ink-dim`}>{a.date}</td>
                      <td className={`${TD} text-xs`}>{a.user || "system"}</td>
                      <td className={`${TD} max-w-[420px] break-words`}>{a.description}</td>
                      <td className={TD}>{a.clientId ? <ClientLink id={a.clientId} /> : "—"}</td>
                      <td className={`${TD} font-mono text-xs text-ink-dim`}>{a.ip || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4">
              <Pager base="/admin/system" page={activity.page} perPage={activity.perPage} total={activity.total} params={{ description: q || undefined }} />
            </div>
          </>
        ) : null}
      </Card>
    </div>
  );
}
