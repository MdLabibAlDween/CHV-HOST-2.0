"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  acceptQuoteAction,
  addContactAction,
  cancelRequestAction,
  deleteContactAction,
  setInvoiceGatewayAction,
  startTopUpAction,
  updateContactAction,
  type PortalState,
} from "@/app/actions/portal";
import { FormMessage, inputCls } from "./AuthForms";
import type { CustomerContact, Invoice } from "@/lib/backend/types";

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
  /** pay button label; {amount} is replaced with the live formatted balance */
  button: string;
  action: string;
  /** short explanation under the button */
  note: string;
};

function fmtInvoiceMoney(n: number, prefix: string) {
  return `${prefix}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Invoice line items, totals and payment box. Changing the payment method
 * dropdown updates the WHMCS invoice (gateway + Gateway Fees addon fee line)
 * and refreshes the items, totals, balance and pay button live.
 */
export function InvoicePaymentPanel({
  initialInvoice,
  unpaid,
  options,
  defaultId,
}: {
  initialInvoice: Invoice;
  unpaid: boolean;
  options: PayOption[];
  defaultId: string;
}) {
  const [invoice, setInvoice] = useState(initialInvoice);
  const [selected, setSelected] = useState(defaultId || options[0]?.id || "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const current = options.find((o) => o.id === selected) ?? options[0];
  const balanceText = fmtInvoiceMoney(invoice.balance, invoice.currencyPrefix);

  const changeMethod = (next: string) => {
    if (!current || next === selected) return;
    const prev = selected;
    setSelected(next);
    setError("");
    startTransition(async () => {
      try {
        const res = await setInvoiceGatewayAction(invoice.id, next);
        if (res.ok) {
          setInvoice(res.invoice);
          setSelected(options.some((o) => o.id === res.invoice.paymentMethod) ? res.invoice.paymentMethod : next);
        } else {
          setSelected(prev);
          setError(res.error || "Could not change the payment method.");
        }
      } catch {
        setSelected(prev);
        setError("Could not change the payment method. Please try again.");
      }
    });
  };

  return (
    <>
      <table className="w-full text-sm">
        <tbody>
          {invoice.items.map((it, i) => (
            <tr key={`${i}-${it.description}`} className="border-b border-line">
              <td className="px-6 py-3 text-ink">
                {it.description}
                {it.type === "Fee" ? (
                  <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 align-middle text-[10px] font-semibold tracking-wide text-heading uppercase">
                    Gateway fee
                  </span>
                ) : null}
              </td>
              <td className="px-6 py-3 text-right font-mono text-heading">{fmtInvoiceMoney(it.amount, invoice.currencyPrefix)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="space-y-1.5 p-6 text-sm">
        <div className="flex justify-between">
          <dt className="text-ink-dim">Subtotal</dt>
          <dd className="font-mono text-heading">{fmtInvoiceMoney(invoice.subtotal, invoice.currencyPrefix)}</dd>
        </div>
        {invoice.tax > 0 ? (
          <div className="flex justify-between">
            <dt className="text-ink-dim">Tax</dt>
            <dd className="font-mono text-heading">{fmtInvoiceMoney(invoice.tax, invoice.currencyPrefix)}</dd>
          </div>
        ) : null}
        {invoice.credit > 0 ? (
          <div className="flex justify-between">
            <dt className="text-ink-dim">Credit applied</dt>
            <dd className="font-mono text-heading">-{fmtInvoiceMoney(invoice.credit, invoice.currencyPrefix)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-line pt-3 text-base">
          <dt className="font-semibold text-heading">{unpaid ? "Balance due" : "Total"}</dt>
          <dd className="font-mono text-xl font-bold text-heading">{fmtInvoiceMoney(unpaid ? invoice.balance : invoice.total, invoice.currencyPrefix)}</dd>
        </div>
      </dl>

      {invoice.notes ? (
        <div className="border-t border-line px-6 py-4">
          <p className="text-xs font-semibold tracking-wider text-ink-dim uppercase">Notes</p>
          <p className="mt-1 text-sm whitespace-pre-wrap text-ink">{invoice.notes}</p>
        </div>
      ) : null}

      {unpaid ? (
        <div className="border-t border-line p-6">
          {current ? (
            <div className="space-y-4">
              {options.length > 1 ? (
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-ink">Payment method</span>
                  <select value={selected} onChange={(e) => changeMethod(e.target.value)} disabled={pending} className={`${inputCls} disabled:opacity-60`}>
                    {options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  {pending ? <span className="mt-1.5 block text-xs text-ink-dim">Updating invoice total…</span> : null}
                </label>
              ) : null}
              {error ? <p className="rounded-xl border border-bad/40 bg-bad/10 px-3 py-2 text-xs text-bad">{error}</p> : null}
              <form action={current.action} method="post">
                <button disabled={pending} className="btn btn-primary w-full !py-3.5 text-base disabled:opacity-60">
                  {pending ? "Updating invoice…" : current.button.replace("{amount}", balanceText)}
                </button>
              </form>
              <p className="text-center text-xs text-ink-dim">{current.note}</p>
              <div className="flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/payments/pay-with-eps.png"
                  width={1600}
                  height={275}
                  alt="Pay with EPS (Easy Payment System): Visa, Mastercard, American Express, Nagad, Rocket and others"
                  className="h-auto w-full max-w-xl rounded-xl"
                />
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-warn/30 bg-warn/5 px-4 py-3 text-center text-sm text-ink-dim">
              Online payment is being set up. Please contact support to pay this invoice for now.
            </p>
          )}
        </div>
      ) : null}
    </>
  );
}
