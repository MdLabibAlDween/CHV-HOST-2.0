import type { Metadata } from "next";
import { DomainSearch } from "@/components/DomainSearch";
import { CtaBand } from "@/components/CtaBand";
import { getContent } from "@/lib/content";
import { backend } from "@/lib/backend";
import type { TldPrice } from "@/lib/backend/types";

export const revalidate = 3600;

const taka = (n: number | null) => (n == null ? "—" : `৳${n.toLocaleString("en-US")}`);

/** Every extension WHMCS sells, cheapest first; empty if WHMCS can't be reached. */
async function priceList(): Promise<TldPrice[]> {
  try {
    const list = await backend().tldPriceList("BDT");
    return list.filter((t) => t.register != null).sort((a, b) => (a.register ?? 0) - (b.register ?? 0));
  } catch {
    return [];
  }
}

export const metadata: Metadata = { title: "Domains", description: "Search and register .com, .net, .xyz, .shop and other popular domain extensions, priced in Taka." };

const PERKS = [
  ["Register", "Get a new domain in minutes, billed in Taka.", "M12 5v14M5 12h14"],
  ["Transfer", "Move an existing domain to CHV Host with your EPP code.", "M4 12h13m-4-4 4 4-4 4M20 5v14"],
  ["Free DNS", "Manage records easily, included with every domain.", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"],
];

export default async function DomainsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [{ q }, content, prices] = await Promise.all([searchParams, getContent(), priceList()]);
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="glow-brand pointer-events-none absolute -top-40 left-1/3 h-96 w-96 max-w-[75vw]" aria-hidden />
        <div className="relative mx-auto max-w-3xl px-4 pt-14 pb-6 text-center sm:px-6 lg:pt-20">
          <p className="animate-fade-up text-sm font-semibold tracking-wider text-accent uppercase">Domains</p>
          <h1 className="animate-fade-up mt-3 text-4xl leading-tight font-extrabold tracking-tight text-heading sm:text-5xl" style={{ animationDelay: "80ms" }}>
            Claim your <span className="grad-text">name</span> online
          </h1>
          <p className="animate-fade-up mx-auto mt-5 max-w-xl text-base text-ink-dim sm:text-lg" style={{ animationDelay: "160ms" }}>
            .com, .net, .org, .xyz, .shop and more. Search below and availability is checked live.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="animate-fade-up" style={{ animationDelay: "240ms" }}>
          <DomainSearch initialQuery={(q ?? "").slice(0, 253)} />
        </div>
      </section>

      {prices.length ? (
        <section className="mx-auto max-w-4xl px-4 pt-14 sm:px-6" aria-labelledby="tld-prices">
          <h2 id="tld-prices" className="text-center text-2xl font-extrabold tracking-tight text-heading">Domain prices</h2>
          <p className="mt-2 text-center text-sm text-ink-dim">1-year prices in Taka, straight from our billing system.</p>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-xs tracking-wider text-ink-dim uppercase">
                  <th className="px-5 py-3 font-semibold">Extension</th>
                  <th className="px-5 py-3 font-semibold">Register</th>
                  <th className="px-5 py-3 font-semibold">Renew</th>
                  <th className="px-5 py-3 font-semibold">Transfer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {prices.map((t) => (
                  <tr key={t.tld}>
                    <td className="px-5 py-3 font-mono font-semibold text-heading">.{t.tld}</td>
                    <td className="px-5 py-3 font-semibold text-heading">{taka(t.register)}</td>
                    <td className="px-5 py-3 text-ink">{taka(t.renew)}</td>
                    <td className="px-5 py-3 text-ink">{taka(t.transfer)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-center text-xs text-ink-dim">
            To transfer a domain you own, search for it above and press Transfer. We ask for the EPP code at checkout.
          </p>
        </section>
      ) : null}

      <section className="mx-auto max-w-5xl px-4 pt-16 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {PERKS.map(([t, d, icon]) => (
            <div key={t} className="spot rounded-2xl border border-white/10 bg-surface p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-primary to-secondary text-white">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={icon} />
                </svg>
              </span>
              <p className="mt-4 font-bold text-heading">{t}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-dim">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <CtaBand phone={content.contact.phone} title="Need help choosing a domain?" text="Our team can suggest names and extensions that fit your business." subject="Domain help" />
    </>
  );
}
