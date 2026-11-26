import type { Metadata } from "next";
import Link from "next/link";
import { PlanGrid } from "@/components/PlanGrid";
import { CtaBand } from "@/components/CtaBand";
import { getCatalog } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { servicesWith } from "@/lib/services";

// plans and prices come from WHMCS: refresh at most a minute after a change there
export const revalidate = 60;
export const metadata: Metadata = { title: "Pricing", description: "Every CHV Host plan in one place, priced live from our billing system." };

export default async function PricingPage() {
  const [catalog, content] = await Promise.all([getCatalog(), getContent()]);
  const sections = servicesWith(content.services).map((s) => ({
    service: s,
    products: catalog.products.filter((p) => (content.groupMap[s.slug] ?? []).includes(p.gid)),
  })).filter((x) => x.products.length);

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="glow-brand pointer-events-none absolute -top-40 left-1/3 h-96 w-96 max-w-[75vw]" aria-hidden />
        <div className="relative mx-auto max-w-3xl px-4 pt-14 pb-4 text-center sm:px-6 lg:pt-20">
          <p className="animate-fade-up text-sm font-semibold tracking-wider text-accent uppercase">Pricing</p>
          <h1 className="animate-fade-up mt-3 text-4xl leading-tight font-extrabold tracking-tight text-heading sm:text-5xl" style={{ animationDelay: "80ms" }}>
            Every plan, <span className="grad-text">one page</span>
          </h1>
          <p className="animate-fade-up mx-auto mt-5 max-w-2xl text-base text-ink-dim sm:text-lg" style={{ animationDelay: "160ms" }}>
            Prices come straight from our billing system. No setup fees unless shown, and a 7-day money-back guarantee on shared and reseller hosting.
          </p>
          <nav className="animate-fade-up mt-8 flex flex-wrap justify-center gap-2" aria-label="Jump to" style={{ animationDelay: "240ms" }}>
            {sections.map(({ service }) => (
              <a
                key={service.slug}
                href={`#${service.slug}`}
                className="rounded-full border border-white/10 bg-surface px-4 py-1.5 text-sm text-ink-dim transition hover:border-primary/50 hover:text-heading"
              >
                {service.title}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {sections.map(({ service, products }) => (
          <section key={service.slug} id={service.slug} className="scroll-mt-28 pt-16">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">{service.title}</h2>
                <p className="mt-1 text-sm text-ink-dim">{service.short}</p>
              </div>
              <Link href={`/${service.slug}`} className="text-sm font-semibold text-accent hover:underline">
                About {service.title} →
              </Link>
            </div>
            <PlanGrid products={products} currencies={catalog.currencies} />
          </section>
        ))}
      </div>

      <CtaBand phone={content.contact.phone} />
    </>
  );
}
