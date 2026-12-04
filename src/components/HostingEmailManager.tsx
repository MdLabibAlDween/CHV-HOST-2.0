"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createEmailAccountAction,
  deleteEmailAccountAction,
  setEmailPasswordAction,
  setEmailQuotaAction,
} from "@/app/actions/hosting";
import { FormMessage, inputCls } from "./AuthForms";
import { fmtMb } from "./PortalUi";
import type { EmailAccount } from "@/lib/backend/types";

const btnPrimary = "btn btn-primary !py-2 text-sm disabled:opacity-60";
const btnGhost = "btn btn-ghost border border-line !py-2 text-sm disabled:opacity-60";

function CreateEmailForm({ serviceId, domains, defaultDomain }: { serviceId: number; domains: string[]; defaultDomain: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(createEmailAccountAction, null);
  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  const selected = domains.includes(defaultDomain) ? defaultDomain : domains[0] ?? "";
  return (
    <div>
      <form ref={formRef} action={action} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input type="hidden" name="serviceId" value={serviceId} />
        <label className="block text-sm sm:col-span-2 lg:col-span-2">
          <span className="mb-1.5 block text-ink-dim">Mailbox</span>
          <span className="flex overflow-hidden rounded-xl border border-line bg-page/60 focus-within:border-primary/60">
            <input
              name="login"
              required
              maxLength={64}
              placeholder="sales"
              autoComplete="off"
              className="bare min-w-0 flex-1 bg-transparent px-3 py-2.5 text-heading outline-none"
            />
            <span className="flex items-center border-l border-line px-2 text-ink-dim">@</span>
            <select
              name="domain"
              defaultValue={selected}
              aria-label="Email domain"
              className="bare max-w-[11rem] bg-transparent px-1 text-sm text-heading outline-none"
            >
              {domains.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </span>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block text-ink-dim">Password</span>
          <input type="password" name="password" required minLength={8} maxLength={100} autoComplete="new-password" className={inputCls} />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block text-ink-dim">Quota (MB)</span>
          <input type="number" name="quota" min={0} max={1_000_000} defaultValue={0} className={inputCls} />
        </label>
        <div className="flex items-end">
          <button type="submit" className={btnPrimary + " w-full sm:w-auto"} disabled={pending || domains.length === 0}>
            {pending ? "Creating…" : "Create account"}
          </button>
        </div>
      </form>
      <p className="mt-2 text-xs text-ink-dim">Use 0 MB for unlimited storage. The password is only needed for mail apps; Webmail opens without it.</p>
      <div className="mt-3">
        <FormMessage state={state} />
      </div>
    </div>
  );
}

function AccountRow({ serviceId, account }: { serviceId: number; account: EmailAccount }) {
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "quota" | null>(null);
  const [pwState, pwAction, pwPending] = useActionState(setEmailPasswordAction, null);
  const [quotaState, quotaAction, quotaPending] = useActionState(setEmailQuotaAction, null);
  const [delState, delAction, delPending] = useActionState(deleteEmailAccountAction, null);

  useEffect(() => {
    if (pwState?.ok) setMode(null);
  }, [pwState]);
  useEffect(() => {
    if (quotaState?.ok) {
      setMode(null);
      router.refresh();
    }
  }, [quotaState, router]);
  useEffect(() => {
    if (delState?.ok) router.refresh();
  }, [delState, router]);

  return (
    <li className="rounded-xl border border-white/10 bg-page/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-heading">{account.email}</p>
          <p className="text-xs text-ink-dim">
            {fmtMb(account.used)} used of {account.quota > 0 ? fmtMb(account.quota) : "unlimited"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/account/services/${serviceId}/webmail?email=${encodeURIComponent(account.email)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={btnGhost}
          >
            Webmail
          </a>
          <button type="button" className={btnGhost} onClick={() => setMode(mode === "password" ? null : "password")}>
            Password
          </button>
          <button type="button" className={btnGhost} onClick={() => setMode(mode === "quota" ? null : "quota")}>
            Quota
          </button>
          <form
            action={delAction}
            onSubmit={(e) => {
              if (!window.confirm(`Delete ${account.email}? All mail in this mailbox will be removed.`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="serviceId" value={serviceId} />
            <input type="hidden" name="email" value={account.email} />
            <button type="submit" className="text-xs font-semibold text-bad hover:underline disabled:opacity-60" disabled={delPending}>
              {delPending ? "Deleting…" : "Delete"}
            </button>
          </form>
        </div>
      </div>

      {mode === "password" ? (
        <form action={pwAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-white/10 pt-3">
          <input type="hidden" name="serviceId" value={serviceId} />
          <input type="hidden" name="email" value={account.email} />
          <label className="block min-w-[200px] flex-1 text-sm">
            <span className="mb-1.5 block text-ink-dim">New password for {account.email}</span>
            <input type="password" name="password" required minLength={8} maxLength={100} autoComplete="new-password" className={inputCls} />
          </label>
          <button type="submit" className={btnPrimary} disabled={pwPending}>{pwPending ? "Saving…" : "Save password"}</button>
          <button type="button" className={btnGhost} onClick={() => setMode(null)}>Cancel</button>
        </form>
      ) : null}

      {mode === "quota" ? (
        <form action={quotaAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-white/10 pt-3">
          <input type="hidden" name="serviceId" value={serviceId} />
          <input type="hidden" name="email" value={account.email} />
          <label className="block min-w-[200px] flex-1 text-sm">
            <span className="mb-1.5 block text-ink-dim">Quota in MB (0 = unlimited) for {account.email}</span>
            <input type="number" name="quota" min={0} max={1_000_000} defaultValue={account.quota} className={inputCls} />
          </label>
          <button type="submit" className={btnPrimary} disabled={quotaPending}>{quotaPending ? "Saving…" : "Save quota"}</button>
          <button type="button" className={btnGhost} onClick={() => setMode(null)}>Cancel</button>
        </form>
      ) : null}

      <div className="mt-3 space-y-2">
        <FormMessage state={pwState} />
        <FormMessage state={quotaState} />
        <FormMessage state={delState} />
      </div>
    </li>
  );
}

export function HostingEmailManager({
  serviceId,
  accounts,
  domains,
  defaultDomain,
}: {
  serviceId: number;
  accounts: EmailAccount[];
  domains: string[];
  defaultDomain: string;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" aria-labelledby="email-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="email-title" className="text-lg font-bold text-heading">Email accounts</h2>
          <p className="text-sm text-ink-dim">Create, manage and open mailboxes without leaving your account.</p>
        </div>
        <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-ink-dim">
          {accounts.length} mailbox{accounts.length === 1 ? "" : "es"}
        </span>
      </div>

      {accounts.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-line p-5 text-sm text-ink-dim">
          No email accounts yet. Create your first mailbox below.
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {accounts.map((a) => (
            <AccountRow key={a.email} serviceId={serviceId} account={a} />
          ))}
        </ul>
      )}

      <div className="mt-6 border-t border-white/10 pt-5">
        <h3 className="text-sm font-semibold text-heading">Create an email account</h3>
        {domains.length === 0 ? (
          <p className="mt-3 text-sm text-ink-dim">Email domains are not available right now. Open a ticket and we will check the hosting account.</p>
        ) : (
          <CreateEmailForm serviceId={serviceId} domains={domains} defaultDomain={defaultDomain} />
        )}
      </div>
    </section>
  );
}
