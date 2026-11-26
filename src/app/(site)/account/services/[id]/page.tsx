import Link from "next/link";
import { notFound } from "next/navigation";
import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, StatusBadge } from "@/components/PortalUi";
import { VpsControls } from "@/components/VpsControls";
import { ServerAccess } from "@/components/ServerAccess";
import { virtualizorConfigured, virtualizorPanelUrl, vpsInfo, type VpsInfo } from "@/lib/virtualizor";

export const dynamic = "force-dynamic";

function Spec({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-white/10 bg-page/50 p-4">
      <dt className="text-[11px] font-semibold tracking-wider text-ink-dim uppercase">{label}</dt>
      <dd className={`mt-1 truncate text-heading ${mono ? "font-mono text-sm" : "font-semibold"}`}>{value}</dd>
    </div>
  );
}

export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await requireCustomer(`/account/services/${id}`);
  const service = (await backend().services(c.clientId)).find((s) => s.id === Number(id));
  if (!service) notFound();

  let vps: VpsInfo | null = null;
  let vpsError = "";
  if (service.vpsid && virtualizorConfigured()) {
    try {
      vps = await vpsInfo(service.vpsid);
    } catch (e) {
      console.error("VPS info failed", { service: service.id, error: (e as Error).message });
      vpsError = "We could not reach the server panel just now. Please refresh in a minute.";
    }
  }
  const active = service.status === "Active";
  // VPS / RDP / dedicated: show login details (IP, root/Administrator, password on request)
  const isServer = Boolean(service.vpsid || service.os || /vps|rdp|server|dedicated/i.test(`${service.group} ${service.name}`));
  const windows = /win/i.test(`${service.os ?? ""} ${vps?.os ?? ""} ${service.name}`) || /rdp/i.test(service.name);
  const panel = virtualizorPanelUrl();
  const help = `/account/tickets?subject=${encodeURIComponent(`Help with ${service.name}${service.domain ? ` (${service.domain})` : ""}`)}`;

  return (
    <div className="space-y-6">
      <Link href="/account/services" className="text-sm text-ink-dim hover:text-heading">← All services</Link>

      <div className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight text-heading">{service.name}</h1>
            <p className="text-sm text-ink-dim">{[service.group, service.domain || vps?.hostname].filter(Boolean).join(" · ")}</p>
          </div>
          <StatusBadge status={service.status} />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-xs text-ink-dim">Billing</dt><dd className="text-heading">{service.cycle}</dd></div>
          <div><dt className="text-xs text-ink-dim">Next due</dt><dd className="text-heading">{fmtDate(service.nextDueDate)}</dd></div>
          {service.username ? <div><dt className="text-xs text-ink-dim">Username</dt><dd className="font-mono text-heading">{service.username}</dd></div> : null}
          {service.ip ? <div><dt className="text-xs text-ink-dim">IP</dt><dd className="font-mono text-heading">{service.ip}</dd></div> : null}
        </dl>
      </div>

      {isServer ? (
        <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" aria-labelledby="access-title">
          <h2 id="access-title" className="text-lg font-bold text-heading">Server access</h2>
          {active ? (
            <div className="mt-4">
              <ServerAccess
                serviceId={service.id}
                ip={service.ip || vps?.ips[0]}
                extraIps={(service.assignedIps ?? []).filter((x) => x !== service.ip)}
                username={windows ? "Administrator" : "root"}
                hostname={service.domain || vps?.hostname}
                os={service.os || vps?.os}
              />
            </div>
          ) : service.status === "Pending" ? (
            <p className="mt-3 text-sm text-ink-dim">
              Your server is created automatically as soon as the invoice is paid. The IP address and login details then appear here, and we email them to you.
            </p>
          ) : (
            <p className="mt-3 text-sm text-ink-dim">Login details are shown while the service is active.</p>
          )}
        </section>
      ) : null}

      {service.vpsid ? (
        <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" aria-labelledby="vps-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="vps-title" className="text-lg font-bold text-heading">Server</h2>
            {vps ? (
              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${vps.running ? "bg-good/15 text-good" : "bg-white/10 text-ink-dim"}`}>
                <span className={`h-2 w-2 rounded-full ${vps.running ? "animate-pulse bg-good" : "bg-ink-dim"}`} />
                {vps.running ? "Running" : "Stopped"}
              </span>
            ) : null}
          </div>

          {!virtualizorConfigured() ? (
            <p className="mt-4 text-sm text-ink-dim">Server controls are being set up. Open a ticket if you need your server started, stopped or restarted.</p>
          ) : vpsError ? (
            <p className="mt-4 text-sm text-bad">{vpsError}</p>
          ) : vps ? (
            <>
              <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Spec label="Hostname" value={vps.hostname || "-"} mono />
                <Spec label="IP address" value={vps.ips.join(", ") || service.ip || "-"} mono />
                <Spec label="CPU" value={`${vps.cores} core${vps.cores === 1 ? "" : "s"}`} />
                <Spec label="RAM" value={vps.ram >= 1024 ? `${+(vps.ram / 1024).toFixed(1)} GB` : `${vps.ram} MB`} />
                <Spec label="Disk" value={`${vps.disk} GB NVMe`} />
                {vps.os ? <Spec label="Operating system" value={vps.os} /> : null}
              </dl>
              <div className="mt-6">
                <h3 className="mb-3 text-sm font-semibold text-heading">Power</h3>
                {active ? (
                  <VpsControls serviceId={service.id} running={vps.running} />
                ) : (
                  <p className="text-sm text-ink-dim">Power controls are available while the service is active.</p>
                )}
              </div>
            </>
          ) : null}

          <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-dim">
              Reinstall the OS, open the console, change rDNS and more in your server control panel. Sign in with the login details we emailed you.
            </p>
            {panel && active ? (
              <a href={panel} target="_blank" rel="noopener noreferrer" className="btn btn-primary shrink-0">
                Open control panel
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />
                </svg>
              </a>
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Link href={help} className="btn btn-ghost !py-2 text-sm">Get help with this service</Link>
      </div>
    </div>
  );
}
