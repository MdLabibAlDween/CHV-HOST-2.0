"use client";

import { useState, useTransition } from "react";
import { revealServicePasswordAction } from "@/app/actions/vps";

/** Login details of a customer's server, with the password loaded only when asked for. */
export function ServerAccess({
  serviceId,
  ip,
  extraIps,
  username,
  hostname,
  os,
}: {
  serviceId: number;
  ip?: string;
  extraIps: string[];
  username: string;
  hostname?: string;
  os?: string;
}) {
  const [password, setPassword] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  const reveal = () =>
    start(async () => {
      setError("");
      const r = await revealServicePasswordAction(serviceId);
      if (r.password) setPassword(r.password);
      else setError(r.error ?? "Could not load the password.");
    });

  const row = (label: string, value: string, mono = true) => (
    <div className="rounded-xl border border-white/10 bg-page/50 p-4">
      <dt className="text-[11px] font-semibold tracking-wider text-ink-dim uppercase">{label}</dt>
      <dd className={`mt-1 break-all text-heading ${mono ? "font-mono text-sm" : "font-semibold"}`}>{value}</dd>
    </div>
  );

  return (
    <div>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {row("IP address", ip || "Being assigned")}
        {extraIps.length ? row("Extra IPs", extraIps.join(", ")) : null}
        {row("Username", username)}
        {hostname ? row("Hostname", hostname) : null}
        {os ? row("Operating system", os, false) : null}
        <div className="rounded-xl border border-white/10 bg-page/50 p-4">
          <dt className="text-[11px] font-semibold tracking-wider text-ink-dim uppercase">Password</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2">
            {password ? (
              <>
                <span className="font-mono text-sm break-all text-heading">{password}</span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(password);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    } catch {
                      /* clipboard blocked: the password is visible anyway */
                    }
                  }}
                  className="text-xs text-accent hover:underline"
                >
                  {copied ? "Copied" : "Copy"}
                </button>
                <button type="button" onClick={() => setPassword(null)} className="text-xs text-ink-dim hover:text-heading">
                  Hide
                </button>
              </>
            ) : (
              <button type="button" onClick={reveal} disabled={pending} className="text-sm font-semibold text-accent hover:underline disabled:opacity-60">
                {pending ? "Loading…" : "Show password"}
              </button>
            )}
          </dd>
          {error ? <p className="mt-1 text-xs text-bad">{error}</p> : null}
        </div>
      </dl>
      <p className="mt-3 text-xs text-ink-dim">
        Connect with SSH (Linux) or Remote Desktop (Windows) to the IP address above. Change the password after your first login if you like.
      </p>
    </div>
  );
}
