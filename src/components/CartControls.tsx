"use client";

import Link from "next/link";
import { createContext, useContext, useActionState, useRef, useState, type ReactNode } from "react";
import { setCartDomainAction, setCartFieldsAction, setCycleAction, placeOrderAction } from "@/app/actions/customer";
import type { Currency } from "@/lib/types";
import { FormMessage, inputCls } from "./AuthForms";
import { RootPasswordField } from "./ServerSetup";

type FeeInfo = { amount: number; note: string };

type PaymentMethodCtx = { selected: string; setSelected: (method: string) => void };
const PaymentMethodContext = createContext<PaymentMethodCtx | null>(null);

/** Shares the selected gateway between the checkout form and the order summary. */
export function PaymentMethodProvider({ initial, children }: { initial: string; children: ReactNode }) {
  const [selected, setSelected] = useState(initial);
  return <PaymentMethodContext.Provider value={{ selected, setSelected }}>{children}</PaymentMethodContext.Provider>;
}

function cartMoney(n: number, currency: Pick<Currency, "code" | "prefix" | "suffix">) {
  const suffix = currency.suffix && currency.suffix.trim() !== currency.code ? currency.suffix : "";
  return `${currency.prefix}${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}${suffix}`;
}

/** Order summary totals that update live when the payment method changes. */
export function CheckoutTotals({
  subtotal,
  currency,
  hasUnpriced,
  fees,
}: {
  subtotal: number;
  currency: Pick<Currency, "code" | "prefix" | "suffix">;
  hasUnpriced: boolean;
  fees: Record<string, FeeInfo>;
}) {
  const ctx = useContext(PaymentMethodContext);
  const fee = (ctx && fees[ctx.selected]) || { amount: 0, note: "" };
  const total = subtotal + fee.amount;
  const plus = hasUnpriced ? "+" : "";
  return (
    <>
      <div className="mt-4 flex justify-between border-t border-line pt-4 text-sm">
        <span className="text-ink-dim">Subtotal</span>
        <span className="font-mono text-heading">
          {cartMoney(subtotal, currency)}
          {plus}
        </span>
      </div>
      <div className="mt-2 flex justify-between text-sm">
        <span className="text-ink-dim">Payment fee{fee.amount > 0 && fee.note ? ` (${fee.note})` : ""}</span>
        <span className="font-mono text-heading">{fee.amount > 0 ? cartMoney(fee.amount, currency) : "No fee"}</span>
      </div>
      <div className="mt-4 flex justify-between border-t border-line pt-4">
        <span className="font-semibold text-heading">Due today</span>
        <span className="font-mono text-lg font-bold text-heading">
          {cartMoney(total, currency)}
          {plus}
        </span>
      </div>
    </>
  );
}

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

const OS_SUGGESTIONS = [
  "Ubuntu 22.04",
  "Ubuntu 24.04",
  "Debian 12",
  "AlmaLinux 9",
  "Rocky Linux 9",
  "CentOS 7",
  "Windows Server 2019",
  "Windows Server 2022",
  "Windows 10",
];

/** Questions WHMCS asks for this product (e.g. the operating system), saved in the cart. */
export function ProductFields({ id, fields }: { id: string; fields: { id: number; name: string; label: string; required: boolean; value: string }[] }) {
  const [state, action, pending] = useActionState(setCartFieldsAction, null);
  if (!fields.length) return null;
  return (
    <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={id} />
      {fields.map((fd) => {
        const isOs = /^os$/i.test(fd.name.trim());
        return (
          <label key={fd.id} className="block text-sm">
            <span className="mb-1 block text-ink-dim">
              {fd.label}
              {fd.required ? <span className="text-bad"> *</span> : null}
            </span>
            <input
              name={`f_${fd.id}`}
              defaultValue={fd.value}
              required={fd.required}
              maxLength={120}
              list={isOs ? `os-${id}` : undefined}
              placeholder={isOs ? "Choose or type, e.g. Ubuntu 22.04" : ""}
              className={`${inputCls} !py-2 text-sm sm:w-64`}
            />
            {isOs ? (
              <datalist id={`os-${id}`}>
                {OS_SUGGESTIONS.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            ) : null}
          </label>
        );
      })}
      <button disabled={pending} className="btn btn-ghost !py-2 text-sm">{pending ? "Saving…" : "Save"}</button>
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

export function PlaceOrderForm({
  methods,
  subtotal,
  currency,
  hasUnpriced = false,
  fees = {},
  servers = [],
  transfers = [],
}: {
  methods: { module: string; name: string }[];
  subtotal: number;
  currency: Currency;
  hasUnpriced?: boolean;
  /** gateway module -> fee estimate (amount + short label such as "EPS 3%") */
  fees?: Record<string, FeeInfo>;
  /** VPS / RDP / dedicated items that need a root password */
  servers?: { id: string; title: string; hostname: string }[];
  /** domain transfers that need the EPP code */
  transfers?: { id: string; domain: string }[];
}) {
  const [state, action, pending] = useActionState(placeOrderAction, null);
  const ctx = useContext(PaymentMethodContext);
  const fallback = methods.some((m) => m.module === "zinipay") ? "zinipay" : methods[0]?.module ?? "";
  const selected = ctx && methods.some((m) => m.module === ctx.selected) ? ctx.selected : fallback;
  const selectedFee = fees[selected]?.amount ?? 0;
  const totalText = `${cartMoney(subtotal + selectedFee, currency)}${hasUnpriced ? "+" : ""}`;
  return (
    <form action={action} className="space-y-5">
      {transfers.length ? (
        <fieldset className="space-y-3">
          <legend className="mb-3 text-sm font-semibold text-heading">Domain transfer</legend>
          {transfers.map((t) => (
            <label key={t.id} className="block rounded-xl border border-line bg-surface-2 p-4 text-sm">
              <span className="block font-semibold text-heading">EPP / transfer code for {t.domain}</span>
              <input
                name={`epp_${t.id}`}
                required
                minLength={4}
                maxLength={64}
                autoComplete="off"
                spellCheck={false}
                className={`${inputCls} mt-2 !py-2 font-mono text-sm`}
              />
              <span className="mt-2 block text-xs text-ink-dim">Get it from your current registrar and unlock the domain there before ordering.</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {servers.length ? (
        <fieldset className="space-y-3">
          <legend className="mb-3 text-sm font-semibold text-heading">Server access</legend>
          {servers.map((s) => (
            <RootPasswordField key={s.id} id={s.id} title={s.title} hostname={s.hostname} />
          ))}
        </fieldset>
      ) : null}
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-heading">Payment method</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {methods.map((m) => {
            const info = fees[m.module];
            const desc = m.module === "eps" ? "Cards, bank & mobile wallets" : m.module === "zinipay" ? "bKash only" : "";
            return (
              <label key={m.module} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink has-[:checked]:border-blue-400 has-[:checked]:bg-blue-600/10">
                <input
                  type="radio"
                  name="payment"
                  value={m.module}
                  checked={selected === m.module}
                  onChange={() => ctx?.setSelected(m.module)}
                  className="accent-blue-600"
                />
                <span>
                  {m.name}
                  <span className="block text-xs text-ink-dim">
                    {desc ? `${desc} · ` : ""}
                    {info && info.amount > 0 ? `${info.note || "Gateway"} fee ${cartMoney(info.amount, currency)}` : "No gateway fee"}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <label className="flex items-start gap-2 text-sm text-ink-dim">
        <input type="checkbox" name="terms" required className="mt-0.5 h-4 w-4 accent-blue-600" />
        <span>I agree to the <Link href="/terms" target="_blank" className="text-blue-400 hover:text-heading">terms of service</Link> and the <Link href="/refund-policy" target="_blank" className="text-blue-400 hover:text-heading">refund policy</Link>.</span>
      </label>
      <FormMessage state={state} />
      <button disabled={pending} className="btn btn-primary w-full !py-3.5 text-base disabled:opacity-60">
        {pending ? "Placing order…" : `Place order · ${totalText}`}
      </button>
      <p className="text-center text-xs text-ink-dim">You pay on the next step. Card and wallet details are entered only on the payment provider&apos;s secure page.</p>
    </form>
  );
}
