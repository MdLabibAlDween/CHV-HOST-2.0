import type { Metadata } from "next";
import { DomainSearch } from "@/components/DomainSearch";
import { TldPrices } from "@/components/TldPrices";
import { CtaBand } from "@/components/CtaBand";
import { getContent } from "@/lib/content";
import { backend } from "@/lib/backend";
import type { TldPrice } from "@/lib/backend/types";
import { featuredTlds } from "@/lib/tld";

/** Every extension WHMCS sells, in the order set there; empty if WHMCS can't be reached. */
async function priceList(): Promise<{ prices: TldPrice[]; featured: TldPrice[] }> {
  try {
    const sold = (await backend().tldPriceList("BDT")).filter((t) => t.register != null);
    const featured = featuredTlds(sold);
    const rest = sold.filter((t) => !featured.includes(t));
    return { prices: [...featured, ...rest], featured };
  } catch (e) {
    console.error("Domain prices unavailable:", (e as Error).message);
    return { prices: [], featured: [] };
  }
}

export const metadata: Metadata = { title: "Domains", description: "Search and register .com, .net, .xyz, .shop and other popular domain extensions, priced in Taka." };

const PERKS = [
  ["Register", "Search a name, pay in Taka and it is registered to you.", "M12 5v14M5 12h14"],
  ["Transfer", "Move an existing domain to CHV Host with your EPP code.", "M4 12h13m-4-4 4 4-4 4M20 5v14"],
  ["Manage", "Change nameservers, contacts, transfer lock and auto-renew from your account.", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"],
];

export default async function DomainsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [{ q }, content, { prices, featured }] = await Promise.all([searchParams, getContent(), priceList()]);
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
            {prices.length ? `Choose from ${prices.length} extensions, priced in Taka. ` : ""}Availability is checked live with the registry.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="animate-fade-up" style={{ animationDelay: "240ms" }}>
          <DomainSearch initialQuery={(q ?? "").slice(0, 253)} tlds={featured.map((t) => t.tld)} />
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 pt-14 sm:px-6" aria-labelledby="tld-prices">
        <h2 id="tld-prices" className="text-center text-2xl font-extrabold tracking-tight text-heading">Domain prices</h2>
        {prices.length ? (
          <>
            <p className="mt-2 text-center text-sm text-ink-dim">Prices are for 1 year unless marked. The renewal price applies after the first term.</p>
            <TldPrices prices={prices} />
          </>
        ) : (
          <p className="mt-2 text-center text-sm text-ink-dim">The price list could not be loaded just now. Please refresh in a minute.</p>
        )}
      </section>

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
