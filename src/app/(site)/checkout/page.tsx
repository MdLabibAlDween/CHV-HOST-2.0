import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { money, priceCart, readCart } from "@/lib/cart";
import { getCustomer } from "@/lib/session";
import { backend } from "@/lib/backend";
import { epsConfigured } from "@/lib/eps";
import { calcGatewayFee, type GatewayFeeRule } from "@/lib/gateway-fees";
import { resolveGatewayFees } from "@/lib/gateway-settings";
import { LoginForm, RegisterForm } from "@/components/AuthForms";
import { CheckoutTotals, PaymentMethodProvider, PlaceOrderForm } from "@/components/CartControls";
import { logoutAction } from "@/app/actions/customer";
import { Steps } from "@/components/Steps";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

function feeNote(name: string, rule: GatewayFeeRule): string {
  if (!rule.enabled) return name;
  const parts: string[] = [];
  if (rule.percent) parts.push(`${Number(rule.percent.toFixed(4))}%`);
  if (rule.fixed) parts.push(`${rule.fixed} fixed`);
  return parts.length ? `${name} ${parts.join(" + ")}` : name;
}

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const [priced, customer, { mode }, feeRules] = await Promise.all([readCart().then(priceCart), getCustomer(), searchParams, resolveGatewayFees()]);
  if (!priced.lines.length) redirect("/cart");
  const { lines, currency, subtotal } = priced;
  const b = backend();
  const allMethods = customer ? await b.paymentMethods() : [];
  // Only offer gateways this site can actually complete: ZiniPay, and EPS once its credentials are saved (admin/gateways or EPS_* env).
  const epsReady = customer && b.kind !== "demo" ? await epsConfigured() : false;
  const methods = b.kind === "demo" ? allMethods : allMethods.filter((m) => m.module === "zinipay" || (m.module === "eps" && epsReady));
  const feeByGateway: Record<string, { amount: number; note: string }> = {};
  for (const m of methods) {
    const rule = m.module === "eps" ? feeRules.eps : m.module === "zinipay" ? feeRules.zinipay : undefined;
    feeByGateway[m.module] = { amount: calcGatewayFee(rule, subtotal), note: rule ? feeNote(m.name, rule) : m.name };
  }
  const defaultModule = methods.some((m) => m.module === "zinipay") ? "zinipay" : methods[0]?.module ?? "";

  return (
    <div className="relative mx-auto max-w-6xl px-4 pt-12 sm:px-6 lg:pt-16">
      <div className="glow-brand pointer-events-none absolute -top-32 right-0 h-72 w-96 max-w-[70vw] opacity-50" aria-hidden />
      <Steps step={2} />
      <h1 className="mt-8 font-display text-3xl font-bold text-heading sm:text-4xl">Checkout</h1>
      {b.kind === "demo" ? (
        <p className="mt-4 rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-ink">
          Demo mode: WHMCS is not connected, so orders are saved locally for testing and no real payment is taken.
        </p>
      ) : null}

      <PaymentMethodProvider initial={defaultModule}>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="relative rounded-2xl border border-white/10 bg-surface shadow-[0_20px_50px_-30px_rgba(0,0,0,0.8)] p-6 sm:p-8">
          {customer ? (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
                <div>
                  <p className="text-xs tracking-widest text-ink-dim uppercase">Ordering as</p>
                  <p className="mt-1 font-semibold text-heading">{customer.name} · {customer.email}</p>
                </div>
                <form action={logoutAction}>
                  <button className="text-sm text-blue-400 hover:text-heading">Not you? Log out</button>
                </form>
              </div>
              {methods.length ? (
                <PlaceOrderForm
                  methods={methods}
                  subtotal={subtotal}
                  currency={currency}
                  hasUnpriced={priced.hasUnpriced}
                  fees={feeByGateway}
                  servers={lines.flatMap((l) => (l.server ? [{ id: l.item.id, title: l.title, hostname: l.server.hostname }] : []))}
                  transfers={lines.flatMap((l) => (l.item.kind === "domain" && l.item.type === "transfer" ? [{ id: l.item.id, domain: l.item.domain }] : []))}
                />
              ) : (
                <p className="text-sm text-bad">No payment methods are available right now. Please contact support.</p>
              )}
            </>
          ) : (
            <>
              <div className="mb-6 flex gap-2 rounded-xl bg-surface-2 p-1">
                <Link
                  href="/checkout"
                  className={`flex-1 rounded-lg py-2 text-center text-sm ${mode !== "login" ? "bg-linear-to-r from-primary to-secondary text-white shadow" : "text-ink-dim hover:text-heading"}`}
                >
                  New customer
                </Link>
                <Link
                  href="/checkout?mode=login"
                  className={`flex-1 rounded-lg py-2 text-center text-sm ${mode === "login" ? "bg-linear-to-r from-primary to-secondary text-white shadow" : "text-ink-dim hover:text-heading"}`}
                >
                  I have an account
                </Link>
              </div>
              {mode === "login" ? <LoginForm next="/checkout" /> : <RegisterForm next="/checkout" />}
            </>
          )}
        </section>

        <aside className="h-fit relative rounded-2xl border border-white/10 bg-surface shadow-[0_20px_50px_-30px_rgba(0,0,0,0.8)] p-6 lg:sticky lg:top-28 ring-1 ring-primary/10">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-heading">Order summary</h2>
            <Link href="/cart" className="text-xs text-blue-400 hover:text-heading">Edit cart</Link>
          </div>
          <ul className="mt-4 space-y-3 text-sm">
            {lines.map((l) => (
              <li key={l.item.id} className="flex justify-between gap-4">
                <span>
                  <span className="block text-heading">{l.title}</span>
                  <span className="block text-xs text-ink-dim">{l.detail}</span>
                </span>
                <span className="font-mono text-heading">{l.price === null ? "—" : money(l.price + l.setup, currency)}</span>
              </li>
            ))}
          </ul>
          {priced.cart.promo ? <p className="mt-4 text-xs text-ink-dim">Promo code: {priced.cart.promo}</p> : null}
          <CheckoutTotals subtotal={subtotal} currency={currency} hasUnpriced={priced.hasUnpriced} fees={feeByGateway} />
          <ul className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-xs text-ink-dim">
            {["Free SSL on every website", "Support in Bangla and English, 24/7", "Pay with bKash (ZiniPay) or cards, bank & mobile wallets (EPS)", "Payments verified by ZiniPay and EPS"].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <svg viewBox="0 0 20 20" className="mt-px h-4 w-4 shrink-0 text-good" aria-hidden>
                  <circle cx="10" cy="10" r="8" fill="currentColor" fillOpacity="0.15" />
                  <path d="M6.5 10.3l2.3 2.3 4.7-4.7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {t}
              </li>
            ))}
          </ul>
        </aside>
      </div>
      </PaymentMethodProvider>
    </div>
  );
}
