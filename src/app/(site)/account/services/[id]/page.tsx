import Link from "next/link";
import { notFound } from "next/navigation";
import { backend, type EmailAccount, type HostingAccess } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtDate, fmtMb, fmtMoney, StatusBadge } from "@/components/PortalUi";
import { VpsControls } from "@/components/VpsControls";
import { ServerAccess } from "@/components/ServerAccess";
import { HostingEmailManager } from "@/components/HostingEmailManager";
import { HostingPasswordForm } from "@/components/HostingPasswordForm";
import { CancelRequestForm } from "@/components/PortalForms";
import { virtualizorConfigured, virtualizorPanelUrl, vpsInfo, type VpsInfo } from "@/lib/virtualizor";
import { CPANEL_APPS, CpanelError, listEmailAccounts, mailDomains } from "@/lib/cpanel";

export const dynamic = "force-dynamic";

const SHORTCUTS: { app: keyof typeof CPANEL_APPS; label: string }[] = [
  { app: "email_accounts", label: "Email Accounts" },
  { app: "email_forwarders", label: "Forwarders" },
  { app: "email_autoresponders", label: "Autoresponders" },
  { app: "file_manager", label: "File Manager" },
  { app: "backup", label: "Backup" },
  { app: "domains", label: "Domains" },
  { app: "cron", label: "Cron Jobs" },
  { app: "mysql", label: "MySQL® Databases" },
  { app: "phpmyadmin", label: "phpMyAdmin" },
  { app: "awstats", label: "Awstats" },
];

function Spec({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-white/10 bg-page/50 p-4">
      <dt className="text-[11px] font-semibold tracking-wider text-ink-dim uppercase">{label}</dt>
      <dd className={`mt-1 truncate text-heading ${mono ? "font-mono text-sm" : "font-semibold"}`}>{value}</dd>
    </div>
  );
}

function UsageBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  const tone = pct >= 90 ? "bg-bad" : pct >= 70 ? "bg-warn" : "bg-primary";
  const width = limit > 0 ? Math.max(used > 0 ? 2 : 0, pct) : 0;
  return (
    <div className="rounded-xl border border-white/10 bg-page/30 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-heading">{label}</span>
        <span className="text-xs text-ink-dim">{limit > 0 ? `${fmtMb(used)} of ${fmtMb(limit)}` : `${fmtMb(used)} of Unlimited`}</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${width}%` }} />
      </div>
      <p className="mt-1.5 text-[11px] text-ink-dim">{limit > 0 ? `${pct.toFixed(pct >= 10 ? 0 : 1)}% used` : "Unlimited"}</p>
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
  // Shared hosting: cPanel username + server hostname, and not a server product.
  const isHosting =
    !isServer && Boolean(service.serverHostname && service.username) && !/^(root|administrator)$/i.test(service.username ?? "");
  const windows = /win/i.test(`${service.os ?? ""} ${vps?.os ?? ""} ${service.name}`) || /rdp/i.test(service.name);
  const panel = virtualizorPanelUrl();
  const help = `/account/tickets?subject=${encodeURIComponent(`Help with ${service.name}${service.domain ? ` (${service.domain})` : ""}`)}`;
  const cancelHref = `/account/tickets?subject=${encodeURIComponent(
    `Cancellation request — ${service.name}${service.domain ? ` (${service.domain})` : ""}`,
  )}`;

  let hosting: { access: HostingAccess; accounts: EmailAccount[]; domains: string[]; emailError: string } | null = null;
  if (isHosting) {
    try {
      const access = await backend().hostingAccess(c.clientId, service.id);
      if (access) {
        let accounts: EmailAccount[] = [];
        let domains: string[] = [];
        let emailError = "";
        if (access.apiToken) {
          try {
            [accounts, domains] = await Promise.all([listEmailAccounts(access), mailDomains(access)]);
          } catch (e) {
            emailError =
              e instanceof CpanelError ? e.userMessage : "Email accounts could not be loaded just now. Please refresh in a minute.";
            console.error("hosting email list failed", { service: service.id, error: (e as Error).message });
          }
        } else {
          emailError = "Email management is not enabled for this service yet. Open a ticket and we will turn it on.";
        }
        hosting = { access, accounts, domains, emailError };
      }
    } catch (e) {
      console.error("hosting access failed", { service: service.id, error: (e as Error).message });
    }
  }

  let currencyPrefix = "৳";
  if (isHosting) {
    try {
      currencyPrefix = (await backend().getClient(c.clientId)).currencyPrefix || "৳";
    } catch {
      // keep the BDT prefix; billing details are not worth failing the page for
    }
  }

  const cpanelBase = `/account/services/${service.id}/cpanel`;
  const webmailBase = `/account/services/${service.id}/webmail`;
  const defaultMailDomain =
    hosting?.domains.find((d) => (service.domain || "").toLowerCase().endsWith(d)) ?? hosting?.domains[0] ?? "";
  const displayIp = service.ip || service.serverIp;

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
          {isHosting && service.serverHostname ? <div><dt className="text-xs text-ink-dim">Server</dt><dd className="font-mono text-heading">{service.serverHostname}</dd></div> : null}
          {service.username ? <div><dt className="text-xs text-ink-dim">Username</dt><dd className="font-mono text-heading">{service.username}</dd></div> : null}
          {displayIp ? <div><dt className="text-xs text-ink-dim">IP</dt><dd className="font-mono text-heading">{displayIp}</dd></div> : null}
        </dl>
      </div>

      {isHosting ? (
        hosting ? (
          <>
            <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" aria-labelledby="hosting-title">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id="hosting-title" className="text-lg font-bold text-heading">Hosting</h2>
                  <p className="text-sm text-ink-dim">
                    Package {service.name}
                    {hosting.access.domain ? ` · ${hosting.access.domain}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-good/15 px-3 py-1 text-xs font-semibold text-good">cPanel</span>
              </div>

              {hosting.access.status === "Active" ? (
                <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  <a href={cpanelBase} target="_blank" rel="noopener noreferrer" className="btn btn-primary !py-2.5 text-sm">
                    Log in to cPanel
                  </a>
                  <a href={webmailBase} target="_blank" rel="noopener noreferrer" className="btn btn-ghost border border-line !py-2.5 text-sm">
                    Log in to Webmail
                  </a>
                  <Link href={cancelHref} className="btn btn-ghost border border-line !py-2.5 text-sm">Request cancellation</Link>
                  <Link href="/account/invoices" className="btn btn-ghost border border-line !py-2.5 text-sm">Invoices &amp; payments</Link>
                  {service.domain ? (
                    <a
                      href={`https://${service.domain.replace(/^https?:\/\//, "").replace(/^www\./, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost border border-line !py-2.5 text-sm"
                    >
                      Visit website
                    </a>
                  ) : null}
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-warn/30 bg-warn/10 p-4 text-sm text-ink">
                  Hosting controls are available while the service is active. This service is {hosting.access.status.toLowerCase()}.
                </p>
              )}

              {hosting.access.status === "Active" ? (
                <details className="mt-4 rounded-xl border border-white/10 bg-page/30 p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-heading">Change cPanel password</summary>
                  <p className="mt-2 text-xs text-ink-dim">
                    This changes the password for cPanel, FTP and mail apps. We also update your billing account, so the login buttons on this page keep working.
                  </p>
                  <div className="mt-4">
                    <HostingPasswordForm serviceId={service.id} />
                  </div>
                </details>
              ) : null}

              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div><dt className="text-xs text-ink-dim">Server</dt><dd className="font-mono text-heading">{hosting.access.serverHostname}</dd></div>
                <div><dt className="text-xs text-ink-dim">Username</dt><dd className="font-mono text-heading">{hosting.access.username}</dd></div>
                {hosting.access.serverIp ? <div><dt className="text-xs text-ink-dim">Server IP</dt><dd className="font-mono text-heading">{hosting.access.serverIp}</dd></div> : null}
                <div><dt className="text-xs text-ink-dim">Domain</dt><dd className="truncate text-heading">{hosting.access.domain || "—"}</dd></div>
              </dl>
            </section>

            <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" aria-labelledby="usage-title">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="usage-title" className="text-lg font-bold text-heading">Usage statistics</h2>
                {service.lastUpdated ? <span className="text-xs text-ink-dim">Last updated {fmtDate(service.lastUpdated)}</span> : null}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <UsageBar label="Disk usage" used={service.diskUsage ?? 0} limit={service.diskLimit ?? 0} />
                <UsageBar label="Bandwidth usage" used={service.bandwidthUsage ?? 0} limit={service.bandwidthLimit ?? 0} />
              </div>
            </section>

            {hosting.access.status === "Active" ? (
              <>
                <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" aria-labelledby="shortcuts-title">
                  <h2 id="shortcuts-title" className="text-lg font-bold text-heading">Quick shortcuts</h2>
                  <p className="text-sm text-ink-dim">Open a cPanel tool directly. Each link signs you in automatically.</p>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    {SHORTCUTS.map((s) => (
                      <a
                        key={s.app}
                        href={`${cpanelBase}?app=${s.app}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl border border-white/10 bg-page/30 px-3 py-3 text-sm font-semibold text-heading transition hover:border-primary/40 hover:bg-primary/10 hover:text-accent"
                      >
                        {s.label}
                      </a>
                    ))}
                  </div>
                </section>

                {hosting.emailError ? (
                  <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" aria-labelledby="email-fallback-title">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 id="email-fallback-title" className="text-lg font-bold text-heading">Email accounts</h2>
                      <a href={`${cpanelBase}?app=email_accounts`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost border border-line !py-2 text-sm">
                        Open in cPanel
                      </a>
                    </div>
                    <p className="mt-3 rounded-xl border border-warn/30 bg-warn/10 p-4 text-sm text-ink">{hosting.emailError}</p>
                  </section>
                ) : (
                  <HostingEmailManager
                    serviceId={service.id}
                    accounts={hosting.accounts}
                    domains={hosting.domains}
                    defaultDomain={defaultMailDomain}
                  />
                )}
              </>
            ) : null}

            <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" aria-labelledby="billing-title">
              <h2 id="billing-title" className="text-lg font-bold text-heading">Billing overview</h2>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3 lg:grid-cols-5">
                <div><dt className="text-xs text-ink-dim">Recurring amount</dt><dd className="mt-1 font-semibold text-heading">{fmtMoney(service.amount, currencyPrefix)}</dd></div>
                <div><dt className="text-xs text-ink-dim">Billing cycle</dt><dd className="mt-1 text-heading">{service.cycle || "—"}</dd></div>
                <div><dt className="text-xs text-ink-dim">Payment method</dt><dd className="mt-1 text-heading">{service.paymentMethod || "—"}</dd></div>
                <div><dt className="text-xs text-ink-dim">Registration date</dt><dd className="mt-1 text-heading">{fmtDate(service.registrationDate || "")}</dd></div>
                <div><dt className="text-xs text-ink-dim">Next due date</dt><dd className="mt-1 text-heading">{fmtDate(service.nextDueDate)}</dd></div>
              </dl>
            </section>
          </>
        ) : (
          <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" aria-labelledby="hosting-setup-title">
            <h2 id="hosting-setup-title" className="text-lg font-bold text-heading">Hosting</h2>
            <p className="mt-3 text-sm text-ink-dim">
              Hosting controls are being set up for this service. Please open a ticket and we will finish enabling cPanel and email management.
            </p>
            <Link href={help} className="btn btn-primary mt-4 !py-2 text-sm">Open a ticket</Link>
          </section>
        )
      ) : null}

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

      {!/^(cancelled|terminated)$/i.test(service.status) ? (
        <details className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
          <summary className="cursor-pointer text-sm font-semibold text-heading">Request cancellation</summary>
          <p className="mt-2 mb-4 text-sm text-ink-dim">
            Tell us if you want to end this service. A cancellation request is sent to our team; nothing is removed until it is reviewed and confirmed by email.
          </p>
          <CancelRequestForm serviceId={service.id} />
        </details>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Link href={help} className="btn btn-ghost !py-2 text-sm">Get help with this service</Link>
      </div>
    </div>
  );
}
