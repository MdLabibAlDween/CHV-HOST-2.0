"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { changeEmailAction, changePasswordAction, inviteUserAction, removeUserAction, closeTicketAction, forgotPasswordAction, replyTicketAction, sendResetForMeAction, updateProfileAction } from "@/app/actions/customer";
import { DIVISIONS, FormMessage, inputCls } from "./AuthForms";
import type { ClientDetails } from "@/lib/backend/types";

/** submit without React clearing the fields, so a mistake never loses what was typed */
function keep(action: (d: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
}

function Field({ label, name, value, type = "text", auto }: { label: string; name: string; value: string; type?: string; auto?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block text-ink-dim">{label}</span>
      <input name={name} type={type} required defaultValue={value} autoComplete={auto} className={inputCls} />
    </label>
  );
}

export function ProfileForm({ client }: { client: ClientDetails }) {
  const [state, action, pending] = useActionState(updateProfileAction, null);
  return (
    <form onSubmit={keep(action)} className="grid gap-4 sm:grid-cols-2">
      <Field label="First name" name="firstname" value={client.firstname} auto="given-name" />
      <Field label="Last name" name="lastname" value={client.lastname} auto="family-name" />
      <Field label="Mobile number" name="phonenumber" value={client.phonenumber} type="tel" auto="tel" />
      <Field label="Address" name="address1" value={client.address1} auto="street-address" />
      <Field label="City" name="city" value={client.city} auto="address-level2" />
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Division</span>
        <select name="state" defaultValue={client.state} className={inputCls}>
          {DIVISIONS.includes(client.state) || !client.state ? null : <option value={client.state}>{client.state}</option>}
          {DIVISIONS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <Field label="Postcode" name="postcode" value={client.postcode} auto="postal-code" />
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <div className="sm:col-span-2">
        <button disabled={pending} className="btn btn-primary disabled:opacity-60">
          {pending ? "Saving…" : "Save details"}
        </button>
      </div>
    </form>
  );
}

export function ResetForMeForm() {
  const [state, action, pending] = useActionState(sendResetForMeAction, null);
  return (
    <form action={action} className="space-y-3">
      <FormMessage state={state} />
      <button disabled={pending} className="btn btn-ghost disabled:opacity-60">
        {pending ? "Sending…" : "Email me a password reset link"}
      </button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, null);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Email</span>
        <input name="email" type="email" required autoComplete="email" className={inputCls} />
      </label>
      <FormMessage state={state} />
      <button disabled={pending} className="btn btn-primary w-full disabled:opacity-60">
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}

export function TicketReplyForm({ ticketId }: { ticketId: number }) {
  const [state, action, pending] = useActionState(replyTicketAction, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!state?.ok) return;
    ref.current?.reset();
    router.refresh();
  }, [state, router]);
  return (
    <form
      ref={ref}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-4"
    >
      <input type="hidden" name="ticket" value={ticketId} />
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Your reply</span>
        <textarea name="message" required minLength={2} rows={5} className={inputCls} />
      </label>
      <FormMessage state={state} />
      <button disabled={pending} className="btn btn-primary disabled:opacity-60">
        {pending ? "Sending…" : "Send reply"}
      </button>
    </form>
  );
}

export function CloseTicketButton({ ticketId }: { ticketId: number }) {
  const [state, action, pending] = useActionState(closeTicketAction, null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!window.confirm("Close this ticket? You can open a new one any time.")) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col items-end gap-2"
    >
      <input type="hidden" name="ticket" value={ticketId} />
      <button disabled={pending} className="btn btn-ghost border border-line text-sm disabled:opacity-60">
        {pending ? "Closing…" : "Close ticket"}
      </button>
      {state?.error ? <p role="alert" className="text-xs text-bad">{state.error}</p> : null}
    </form>
  );
}

function useClearOnOk(state: { ok?: string } | null) {
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!state?.ok) return;
    ref.current?.reset();
    router.refresh();
  }, [state, router]);
  return ref;
}

export function ChangeEmailForm({ current }: { current: string }) {
  const [state, action, pending] = useActionState(changeEmailAction, null);
  const ref = useClearOnOk(state);
  return (
    <form ref={ref} onSubmit={keep(action)} className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1.5 block text-ink-dim">New email</span>
        <input name="email" type="email" required autoComplete="email" placeholder={current} className={inputCls} />
      </label>
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1.5 block text-ink-dim">Current password</span>
        <input name="password" type="password" required autoComplete="current-password" className={inputCls} />
      </label>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <div className="sm:col-span-2">
        <button disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Change email"}</button>
      </div>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, null);
  const ref = useClearOnOk(state);
  return (
    <form ref={ref} onSubmit={keep(action)} className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm sm:col-span-2">
        <span className="mb-1.5 block text-ink-dim">Current password</span>
        <input name="current" type="password" required autoComplete="current-password" className={inputCls} />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">New password</span>
        <input name="next" type="password" required minLength={8} autoComplete="new-password" className={inputCls} />
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">New password again</span>
        <input name="again" type="password" required minLength={8} autoComplete="new-password" className={inputCls} />
      </label>
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <div className="sm:col-span-2">
        <button disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Change password"}</button>
      </div>
    </form>
  );
}

const PERMS: [string, string, boolean][] = [
  ["products", "See services", true],
  ["manageproducts", "Manage services (upgrade, cancel)", false],
  ["productsso", "Log in to cPanel / VPS panel", false],
  ["domains", "See domains", true],
  ["managedomains", "Manage domains (nameservers, renew)", false],
  ["invoices", "See and pay invoices", true],
  ["orders", "Place new orders", false],
  ["tickets", "Open and reply to support tickets", true],
  ["profile", "Edit account details", false],
  ["contacts", "Manage contacts", false],
  ["emails", "See emails we sent", false],
];

export function InviteUserForm() {
  const [state, action, pending] = useActionState(inviteUserAction, null);
  const ref = useClearOnOk(state);
  return (
    <form ref={ref} onSubmit={keep(action)} className="space-y-4">
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Their email</span>
        <input name="email" type="email" required autoComplete="off" className={inputCls} />
      </label>
      <fieldset>
        <legend className="mb-2 text-sm text-ink-dim">What they can do</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {PERMS.map(([v, label, on]) => (
            <label key={v} className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="perm" value={v} defaultChecked={on} className="h-4 w-4 accent-blue-600" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <FormMessage state={state} />
      <button disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Sending…" : "Send invite"}</button>
    </form>
  );
}

export function RemoveUserButton({ userId, email }: { userId: number; email: string }) {
  const [state, action, pending] = useActionState(removeUserAction, null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!window.confirm(`Remove access for ${email}?`)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="user" value={userId} />
      <button disabled={pending} className="text-sm text-ink-dim hover:text-bad disabled:opacity-60">{pending ? "Removing…" : "Remove"}</button>
      {state?.error ? <p role="alert" className="text-xs text-bad">{state.error}</p> : null}
    </form>
  );
}
