"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { setCartDomainAction, setCycleAction, placeOrderAction } from "@/app/actions/customer";
import { FormMessage, inputCls } from "./AuthForms";

export function DomainAttach({ id, value }: { id: string; value?: string }) {
  const [state, action, pending] = useActionState(setCartDomainAction, null);
  return (
    <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <label className="sr-only" htmlFor={`d-${id}`}>Domain for this plan</label>
      <input
        id={`d-${id}`}
        name="domain"
        defaultValue={value ?? ""}
        placeholder="Domain for this plan, e.g. myshop.com"
        className={`${inputCls} !py-2 text-sm sm:max-w-xs`}
      />
      <button disabled={pending} className="btn btn-ghost !py-2 text-sm">{pending ? "Saving…" : "Save domain"}</button>
      {state?.error ? <span className="text-xs text-bad">{state.error}</span> : state?.ok ? <span className="text-xs text-good">{state.ok}</span> : null}
    </form>
  );
}

export function CycleSelect({ id, value, options }: { id: string; value: string; options: { value: string; label: string }[] }) {
  const ref = useRef<HTMLFormElement>(null);
  if (options.length < 2) return null;
  return (
    <form ref={ref} action={setCycleAction} className="mt-2">
      <input type="hidden" name="id" value={id} />
      <label className="sr-only" htmlFor={`c-${id}`}>Billing cycle</label>
      <select
        id={`c-${id}`}
        name="cycle"
        defaultValue={value}
        onChange={() => ref.current?.requestSubmit()}
        className="rounded-md border border-line bg-surface-2 px-2 py-1 text-sm text-heading"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </form>
  );
}

export function PlaceOrderForm({ methods, total }: { methods: { module: string; name: string }[]; total: string }) {
  const [state, action, pending] = useActionState(placeOrderAction, null);
  return (
    <form action={action} className="space-y-5">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-heading">Payment method</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {methods.map((m, i) => (
            <label key={m.module} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink has-[:checked]:border-blue-400 has-[:checked]:bg-blue-600/10">
              <input type="radio" name="payment" value={m.module} defaultChecked={i === 0} className="accent-blue-600" />
              {m.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-2 text-sm text-ink-dim">
        <input type="checkbox" name="terms" required className="mt-0.5 h-4 w-4 accent-blue-600" />
        <span>I agree to the <Link href="/terms" target="_blank" className="text-blue-400 hover:text-heading">terms of service</Link> and the <Link href="/refund-policy" target="_blank" className="text-blue-400 hover:text-heading">refund policy</Link>.</span>
      </label>
      <FormMessage state={state} />
      <button disabled={pending} className="btn btn-primary w-full !py-3.5 text-base disabled:opacity-60">
        {pending ? "Placing order…" : `Place order · ${total}`}
      </button>
      <p className="text-center text-xs text-ink-dim">You pay on the next step. Card and wallet details are entered only on the payment provider&apos;s secure page.</p>
    </form>
  );
}
