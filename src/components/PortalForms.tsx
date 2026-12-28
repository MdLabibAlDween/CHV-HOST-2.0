"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  acceptQuoteAction,
  addContactAction,
  cancelRequestAction,
  deleteContactAction,
  startTopUpAction,
  updateContactAction,
  type PortalState,
} from "@/app/actions/portal";
import { FormMessage, inputCls } from "./AuthForms";
import type { CustomerContact } from "@/lib/backend/types";

function useRefreshOnOk(state: PortalState, active = true) {
  const router = useRouter();
  useEffect(() => {
    if (active && state?.ok) router.refresh();
  }, [state, active, router]);
}

export function AcceptQuoteForm({ quoteId }: { quoteId: number }) {
  const [state, action, pending] = useActionState(acceptQuoteAction, null);
  useRefreshOnOk(state);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="quote" value={quoteId} />
      <FormMessage state={state} />
      {state?.ok ? (
        <Link href="/account/invoices" className="btn btn-primary !py-2 text-sm">
          Go to invoices
        </Link>
      ) : (
        <button
          disabled={pending}
          onClick={(e) => {
            if (!confirm("Accept this quote? An invoice will be created for it.")) e.preventDefault();
          }}
          className="btn btn-primary !py-2 text-sm disabled:opacity-60"
        >
          {pending ? "Accepting…" : "Accept quote"}
        </button>
      )}
    </form>
  );
}

function ContactField({ label, name, value, type = "text", required, placeholder }: { label: string; name: string; value?: string; type?: string; required?: boolean; placeholder?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block text-ink-dim">
        {label}
        {required ? " *" : ""}
      </span>
      <input name={name} type={type} required={required} defaultValue={value} placeholder={placeholder} className={inputCls} />
    </label>
  );
}

/** Add a new billing contact (no `contact` prop) or edit an existing one. */
export function ContactForm({ contact }: { contact?: CustomerContact }) {
  const editing = Boolean(contact);
  const [state, action, pending] = useActionState(editing ? updateContactAction : addContactAction, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!state?.ok) return;
    if (!editing) ref.current?.reset();
    router.refresh();
  }, [state, editing, router]);
  return (
    <form ref={ref} action={action} className="grid gap-4 sm:grid-cols-2">
      {contact ? <input type="hidden" name="contact" value={contact.id} /> : null}
      <ContactField label="First name" name="firstname" value={contact?.firstname} required />
      <ContactField label="Last name" name="lastname" value={contact?.lastname} required />
      <ContactField label="Email" name="email" type="email" value={contact?.email} required />
      <ContactField label="Phone" name="phonenumber" type="tel" value={contact?.phonenumber} />
      <ContactField label="Company" name="companyname" value={contact?.companyname} />
      <ContactField label="Country code (2 letters)" name="country" value={contact?.country || "BD"} required placeholder="BD" />
      <div className="sm:col-span-2">
        <ContactField label="Address line 1" name="address1" value={contact?.address1} required />
      </div>
      <div className="sm:col-span-2">
        <ContactField label="Address line 2" name="address2" value={contact?.address2} />
      </div>
      <ContactField label="City" name="city" value={contact?.city} required />
      <ContactField label="State / Division" name="state" value={contact?.state} required />
      <ContactField label="Postcode" name="postcode" value={contact?.postcode} required />
      <div className="sm:col-span-2">
        <FormMessage state={state} />
      </div>
      <div className="sm:col-span-2">
        <button disabled={pending} className="btn btn-primary disabled:opacity-60">
          {pending ? "Saving…" : editing ? "Save contact" : "Add contact"}
        </button>
      </div>
    </form>
  );
}

export function DeleteContactButton({ contactId }: { contactId: number }) {
  const [state, action, pending] = useActionState(deleteContactAction, null);
  useRefreshOnOk(state);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Remove this contact from your account?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="contact" value={contactId} />
      <button disabled={pending} className="text-xs font-semibold text-bad hover:underline disabled:opacity-50">
        {pending ? "Removing…" : "Remove"}
      </button>
      {state?.error ? <p className="mt-1 text-xs text-bad">{state.error}</p> : null}
    </form>
  );
}

const PRESETS = [100, 300, 500, 1000, 2000];

export function AddFundsForm({ prefix, min = 20 }: { prefix: string; min?: number }) {
  const [state, action, pending] = useActionState(startTopUpAction, null);
  const [amount, setAmount] = useState("500");
  return (
    <form action={action} className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setAmount(String(n))}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
              amount === String(n) ? "border-primary/60 bg-primary/15 text-heading" : "border-line bg-surface-2 text-ink-dim hover:text-heading"
            }`}
          >
            {prefix}
            {n.toLocaleString("en-US")}
          </button>
        ))}
      </div>
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Amount ({prefix})</span>
        <input name="amount" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required min={min} className={inputCls} />
      </label>
      <FormMessage state={state} />
      <button disabled={pending} className="btn btn-primary disabled:opacity-60">
        {pending ? "Creating invoice…" : "Continue to payment"}
      </button>
      <p className="text-xs text-ink-dim">
        Next you will see an invoice. Paying it adds the amount to your account credit, which is used automatically on future invoices. Minimum {prefix}
        {min}.
      </p>
    </form>
  );
}

export function CancelRequestForm({ serviceId }: { serviceId: number }) {
  const [state, action, pending] = useActionState(cancelRequestAction, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="service" value={serviceId} />
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">When should it end?</span>
        <select name="type" defaultValue="End of Billing Period" className={inputCls}>
          <option value="End of Billing Period">At the end of the current billing period</option>
          <option value="Immediate">Immediately</option>
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block text-ink-dim">Reason (optional)</span>
        <textarea name="reason" rows={2} maxLength={500} className={inputCls} />
      </label>
      <FormMessage state={state} />
      <button
        disabled={pending}
        onClick={(e) => {
          if (!confirm("Submit a cancellation request for this service?")) e.preventDefault();
        }}
        className="btn btn-ghost !py-2 text-sm disabled:opacity-60"
      >
        {pending ? "Submitting…" : "Request cancellation"}
      </button>
    </form>
  );
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-primary !py-2 text-sm">
      Print / Save as PDF
    </button>
  );
}

export type PayOption = {
  id: "zinipay" | "eps";
  /** option text in the payment method dropdown */
  label: string;
  /** single pay button label for this method */
  button: string;
  action: string;
  /** short explanation under the button */
  note: string;
};

/**
 * Invoice payment box: a "Payment method" dropdown (like WHMCS) that defaults to the gateway
 * chosen on the invoice, and shows ONE pay button for the selected gateway only.
 */
export function InvoicePayPicker({ options, defaultId }: { options: PayOption[]; defaultId: string }) {
  const [selected, setSelected] = useState(defaultId);
  const current = options.find((o) => o.id === selected) ?? options[0];
  if (!current) return null;
  return (
    <div className="space-y-4">
      {options.length > 1 ? (
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-ink">Payment method</span>
          <select value={current.id} onChange={(e) => setSelected(e.target.value)} className={inputCls}>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <form action={current.action} method="post">
        <button className="btn btn-primary w-full !py-3.5 text-base">{current.button}</button>
      </form>
      <p className="text-center text-xs text-ink-dim">{current.note}</p>
    </div>
  );
}
