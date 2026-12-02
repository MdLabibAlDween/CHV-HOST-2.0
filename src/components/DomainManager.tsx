"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  requestDomainEppAction,
  toggleDomainIdProtectAction,
  updateDomainAutoRenewAction,
  updateDomainContactsAction,
  updateDomainLockAction,
  updateDomainNameserversAction,
  type DomainEppState,
} from "@/app/actions/customer";
import { FormMessage, inputCls } from "./AuthForms";
import type { DomainContactSet, DomainContactType } from "@/lib/backend/types";

const primary = "btn btn-primary !py-2 text-sm disabled:opacity-60";
const ghost = "btn btn-ghost border border-line !py-2 text-sm disabled:opacity-60";

function useRefreshOnOk(state: { ok?: string; error?: string } | null) {
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
}

function Note({ children, tone = "dim" }: { children: React.ReactNode; tone?: "dim" | "warn" }) {
  return <p className={`text-sm ${tone === "warn" ? "text-warn" : "text-ink-dim"}`}>{children}</p>;
}

export function NameserverForm({ domainId, current, readError }: { domainId: number; current: string[]; readError?: string }) {
  const [state, action, pending] = useActionState(updateDomainNameserversAction, null);
  useRefreshOnOk(state);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="domain" value={domainId} />
      {current.length ? (
        <p className="text-sm text-ink-dim">
          Current: <span className="font-mono text-ink">{current.join(", ")}</span>
        </p>
      ) : readError ? (
        <Note tone="warn">{readError}</Note>
      ) : (
        <Note>This domain currently uses the registrar&apos;s default nameservers. Set your hosting nameservers below.</Note>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <label key={i} className="block text-sm">
            <span className="mb-1.5 block text-ink-dim">Nameserver {i + 1}{i < 2 ? "" : " (optional)"}</span>
            <input
              name={`ns${i + 1}`}
              required={i < 2}
              defaultValue={current[i] ?? ""}
              placeholder={i === 0 ? "ns1.example.com" : i === 1 ? "ns2.example.com" : ""}
              autoComplete="off"
              spellCheck={false}
              className={`${inputCls} font-mono`}
            />
          </label>
        ))}
      </div>
      <FormMessage state={state} />
      <button disabled={pending} className={primary}>{pending ? "Saving…" : "Save nameservers"}</button>
    </form>
  );
}

export function LockToggle({ domainId, locked }: { domainId: number; locked: "locked" | "unlocked" | "unknown" }) {
  const [state, action, pending] = useActionState(updateDomainLockAction, null);
  useRefreshOnOk(state);
  const isLocked = locked === "locked";
  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={(e) => {
        if (isLocked && !window.confirm("Unlock this domain? It can then be transferred to another registrar. Only do this if you are moving it.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="domain" value={domainId} />
      <input type="hidden" name="locked" value={isLocked ? "0" : "1"} />
      <p className="text-sm text-ink">
        Status:{" "}
        <span className={isLocked ? "font-semibold text-good" : locked === "unknown" ? "text-warn" : "font-semibold text-warn"}>
          {locked === "unknown" ? "could not read from the registrar" : isLocked ? "Locked" : "Unlocked"}
        </span>
      </p>
      <Note>
        {isLocked
          ? "The domain is protected from unauthorised transfers. Unlock it only when you are moving to another registrar."
          : "The domain can be transferred away by anyone with the EPP code. Lock it when you are not moving."}
      </Note>
      <FormMessage state={state} />
      <button disabled={pending} className={isLocked ? ghost : primary}>
        {pending ? "Updating…" : isLocked ? "Unlock domain" : "Lock domain"}
      </button>
    </form>
  );
}

export function AutoRenewToggle({ domainId, autoRenew }: { domainId: number; autoRenew: boolean }) {
  const [state, action, pending] = useActionState(updateDomainAutoRenewAction, null);
  useRefreshOnOk(state);
  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={(e) => {
        if (autoRenew && !window.confirm("Turn off auto-renew? If you forget to renew, the domain will expire and may be lost.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="domain" value={domainId} />
      <input type="hidden" name="autoRenew" value={autoRenew ? "0" : "1"} />
      <p className="text-sm text-ink">
        Status: <span className={autoRenew ? "font-semibold text-good" : "font-semibold text-warn"}>{autoRenew ? "On" : "Off"}</span>
      </p>
      <Note>
        {autoRenew
          ? "We email a renewal invoice before the expiry date. Pay it and we renew the domain automatically."
          : "No renewal invoice will be created automatically. Renew before the expiry date or the domain will lapse."}
      </Note>
      <FormMessage state={state} />
      <button disabled={pending} className={autoRenew ? ghost : primary}>
        {pending ? "Updating…" : autoRenew ? "Turn off auto-renew" : "Turn on auto-renew"}
      </button>
    </form>
  );
}

export function IdProtectToggle({ domainId, enabled }: { domainId: number; enabled: boolean }) {
  const [state, action, pending] = useActionState(toggleDomainIdProtectAction, null);
  useRefreshOnOk(state);
  return (
    <form
      action={action}
      className="space-y-3"
      onSubmit={(e) => {
        if (enabled && !window.confirm("Turn off ID protection? Your name, address, email and phone may become visible in the public WHOIS.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="domain" value={domainId} />
      <input type="hidden" name="enabled" value={enabled ? "0" : "1"} />
      <p className="text-sm text-ink">
        Status: <span className={enabled ? "font-semibold text-good" : "text-ink-dim"}>{enabled ? "On" : "Off"}</span>
      </p>
      <Note>ID protection hides your personal contact details from the public WHOIS database.</Note>
      <FormMessage state={state} />
      <button disabled={pending} className={enabled ? ghost : primary}>
        {pending ? "Updating…" : enabled ? "Turn off ID protection" : "Turn on ID protection"}
      </button>
    </form>
  );
}

export function EppCode({ domainId }: { domainId: number }) {
  const [state, action, pending] = useActionState(requestDomainEppAction, null);
  const [copied, setCopied] = useState(false);
  const epp = state as DomainEppState;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="domain" value={domainId} />
      <Note>You need the EPP (authorisation) code to transfer this domain to another registrar. Keep it private.</Note>
      {epp?.error ? <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-ink">{epp.error}</p> : null}
      {epp && !epp.error ? (
        epp.code ? (
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg border border-line bg-page/60 px-3 py-2 font-mono text-sm text-heading">{epp.code}</code>
            <button
              type="button"
              className={ghost}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(epp.code ?? "");
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        ) : (
          <p role="status" className="rounded-lg border border-good/40 bg-good/10 px-4 py-3 text-sm text-ink">
            The registrar has emailed the EPP code to your address instead. Check your inbox and spam folder.
          </p>
        )
      ) : null}
      <button disabled={pending} className={ghost}>{pending ? "Requesting…" : epp ? "Request again" : "Show EPP code"}</button>
    </form>
  );
}

const CONTACT_TABS: { key: DomainContactType; label: string }[] = [
  { key: "registrant", label: "Registrant" },
  { key: "admin", label: "Admin" },
  { key: "technical", label: "Technical" },
  { key: "billing", label: "Billing" },
];

function ContactField({
  label,
  name,
  value,
  type = "text",
  required = true,
  className = "",
}: {
  label: string;
  name: string;
  value: string;
  type?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1.5 block text-ink-dim">{label}{required ? "" : " (optional)"}</span>
      <input name={name} type={type} required={required} defaultValue={value} autoComplete="off" className={inputCls} />
    </label>
  );
}

/** WHOIS contact details, one set at a time, saved straight to the registrar through WHMCS. */
export function ContactEditor({ domainId, contacts }: { domainId: number; contacts: DomainContactSet | null }) {
  const [type, setType] = useState<DomainContactType>("registrant");
  const [state, action, pending] = useActionState(updateDomainContactsAction, null);
  useRefreshOnOk(state);
  const current = contacts?.[type];
  const label = CONTACT_TABS.find((t) => t.key === type)?.label ?? "Contact";

  if (!contacts) {
    return <Note>Your registrar does not expose WHOIS contact details on the website. Please contact support to change them.</Note>;
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="WHOIS contacts">
        {CONTACT_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={tab.key === type}
            onClick={() => setType(tab.key)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
              tab.key === type ? "bg-primary/15 text-heading ring-1 ring-primary/30" : "text-ink-dim hover:bg-white/5 hover:text-heading"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {type === "registrant" ? (
        <p className="mb-4 rounded-lg border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-ink">
          Changing the registrant name, company or email can count as a change of registrant. The registrar may lock transfers for 60 days.
        </p>
      ) : null}

      <form key={type} action={action} className="grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="domain" value={domainId} />
        <input type="hidden" name="type" value={type} />
        <ContactField label="First name" name="firstName" value={current?.firstName ?? ""} />
        <ContactField label="Last name" name="lastName" value={current?.lastName ?? ""} />
        <ContactField label="Company" name="company" value={current?.company ?? ""} required={false} />
        <ContactField label="Email" name="email" value={current?.email ?? ""} type="email" />
        <ContactField label="Address" name="address1" value={current?.address1 ?? ""} className="sm:col-span-2" />
        <ContactField label="Address 2" name="address2" value={current?.address2 ?? ""} required={false} className="sm:col-span-2" />
        <ContactField label="City" name="city" value={current?.city ?? ""} />
        <ContactField label="State / region" name="state" value={current?.state ?? ""} />
        <ContactField label="Postcode" name="postcode" value={current?.postcode ?? ""} />
        <ContactField label="Country code (2 letters)" name="country" value={current?.country ?? "BD"} />
        <ContactField label="Phone" name="phone" value={current?.phone ?? ""} type="tel" className="sm:col-span-2" />
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <div className="sm:col-span-2">
          <button disabled={pending} className={primary}>{pending ? "Saving…" : `Save ${label.toLowerCase()} contact`}</button>
        </div>
      </form>
    </div>
  );
}
