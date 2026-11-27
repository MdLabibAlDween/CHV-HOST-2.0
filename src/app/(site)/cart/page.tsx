import type { Metadata } from "next";
import Link from "next/link";
import { money, priceCart, readCart, fieldLabel } from "@/lib/cart";
import { getCatalog } from "@/lib/catalog";
import { CYCLES, CYCLE_LABEL } from "@/lib/types";
import { removeCartItemAction, setPromoAction } from "@/app/actions/customer";
import { CycleSelect, ProductFields } from "@/components/CartControls";
import { DomainChoice } from "@/components/DomainChoice";
import { inputCls } from "@/lib/ui-classes";
import { Steps } from "@/components/Steps";
import { ServerSetup } from "@/components/ServerSetup";
import { osTemplates, templatesForPlan } from "@/lib/virtualizor";
import { getContent } from "@/lib/content";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const [priced, catalog] = await Promise.all([readCart().then(priceCart), getCatalog()]);
  const { lines, currency, subtotal } = priced;
  // real OS templates from Virtualizor, only when a server in the cart needs one
  const templates = lines.some((l) => l.server?.osFieldId)
    ? (await osTemplates()).map(({ name, label, distro }) => ({ name, label, distro }))
    : [];
  const windowsGids = (await getContent()).groupMap["windows-rdp"] ?? [];

  return (
    <div className="relative mx-auto max-w-6xl px-4 pt-12 sm:px-6 lg:pt-16">
      <div className="glow-brand pointer-events-none absolute -top-32 right-0 h-72 w-96 max-w-[70vw] opacity-50" aria-hidden />
      <Steps step={1} />
      <h1 className="mt-8 font-display text-3xl font-bold text-heading sm:text-4xl">Your cart</h1>

      {lines.length === 0 ? (
        <div className="mt-8 relative rounded-2xl border border-white/10 bg-surface shadow-[0_20px_50px_-30px_rgba(0,0,0,0.8)] p-10 text-center">
          <p className="text-lg text-heading">Your cart is empty.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/pricing" className="btn btn-primary">Browse plans</Link>
            <Link href="/domains" className="btn btn-ghost">Find a domain</Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <ul className="space-y-3">
            {lines.map((l) => {
              const product = l.item.kind === "product" ? catalog.products.find((p) => p.pid === (l.item as { pid: number }).pid) : undefined;
              const cycleOptions = product
                ? CYCLES.filter((c) => product.pricing[currency.code]?.[c]).map((c) => ({
                    value: c,
                    label: `${CYCLE_LABEL[c]} · ${money(product.pricing[currency.code]![c]!.amount, currency)}`,
                  }))
                : [];
              return (
                <li key={l.item.id} className="relative rounded-2xl border border-white/10 bg-surface shadow-[0_20px_50px_-30px_rgba(0,0,0,0.8)] p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-heading">{l.title}</p>
                      <p className="text-sm text-ink-dim">{l.detail}</p>
                      {l.item.kind === "product" ? <CycleSelect id={l.item.id} value={l.item.cycle} options={cycleOptions} /> : null}
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-lg font-bold text-heading">{l.price === null ? "—" : money(l.price, currency)}</p>
                      {l.setup > 0 ? <p className="text-xs text-warn">+ {money(l.setup, currency)} setup</p> : null}
                      {l.price === null && !l.error ? <p className="text-xs text-ink-dim">Price shown on invoice</p> : null}
                    </div>
                  </div>
                  {l.error ? <p className="mt-2 text-sm text-bad">{l.error}</p> : null}
                  {l.item.kind === "product" && l.fields?.length ? (
                    <ProductFields id={l.item.id} fields={l.fields.map((fd) => ({ ...fd, label: fieldLabel(fd.name) }))} />
                  ) : null}
                  {l.item.kind === "product" && l.server ? (
                    <ServerSetup
                      id={l.item.id}
                      templates={templatesForPlan(templates, Boolean(product && windowsGids.includes(product.gid)))}
                      needsOs={Boolean(l.server.osFieldId)}
                      os={l.server.os}
                      hostname={l.server.hostname}
                    />
                  ) : null}
                  {l.item.kind === "product" && l.wantsDomain
                    ? (() => {
                        const it = l.item;
                        const linked = priced.cart.items.find((d) => d.kind === "domain" && d.for === it.id);
                        const mode = linked?.kind === "domain" ? linked.type : it.domain ? "existing" : undefined;
                        return <DomainChoice id={it.id} current={it.domain} currentMode={mode} />;
                      })()
                    : null}
                  <form action={removeCartItemAction} className="mt-3">
                    <input type="hidden" name="id" value={l.item.id} />
                    <button className="text-xs text-ink-dim hover:text-bad">Remove</button>
                  </form>
                </li>
              );
            })}
          </ul>

          <aside className="h-fit relative rounded-2xl border border-white/10 bg-surface shadow-[0_20px_50px_-30px_rgba(0,0,0,0.8)] p-6 lg:sticky lg:top-28 ring-1 ring-primary/10">
            <h2 className="font-semibold text-heading">Order summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              {lines.map((l) => (
                <div key={l.item.id} className="flex justify-between gap-4">
                  <dt className="truncate text-ink-dim">{l.title}</dt>
                  <dd className="font-mono text-heading">{l.price === null ? "—" : money(l.price + l.setup, currency)}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-line pt-3 text-base">
                <dt className="font-semibold text-heading">Due today</dt>
                <dd className="font-mono font-bold text-heading">{money(subtotal, currency)}{priced.hasUnpriced ? " +" : ""}</dd>
              </div>
            </dl>
            <form action={setPromoAction} className="mt-5 flex gap-2">
              <label htmlFor="promo" className="sr-only">Promo code</label>
              <input id="promo" name="promo" defaultValue={priced.cart.promo ?? ""} placeholder="Promo code" className={`${inputCls} !py-2 text-sm uppercase`} />
              <button className="btn btn-ghost !py-2 text-sm">Apply</button>
            </form>
            {priced.cart.promo ? <p className="mt-2 text-xs text-ink-dim">Code {priced.cart.promo} will be checked and applied on your invoice.</p> : null}
            <Link
              href="/checkout"
              aria-disabled={!priced.valid}
              className={`btn btn-primary mt-6 w-full ${priced.valid ? "" : "pointer-events-none opacity-50"}`}
            >
              Continue to checkout
            </Link>
            <p className="mt-3 text-center text-xs text-ink-dim">Final total, including any discount or tax, is confirmed on your invoice.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
