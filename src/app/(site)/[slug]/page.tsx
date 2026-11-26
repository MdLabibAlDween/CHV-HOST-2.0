import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlanGrid } from "@/components/PlanGrid";
import { CtaBand } from "@/components/CtaBand";
import { getProductsForPage } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { SERVICES, servicesWith } from "@/lib/services";

// plans and prices come from WHMCS: refresh at most a minute after a change there
export const revalidate = 60;
// unknown slugs get notFound() below; dynamicParams = false broke every service page (404) after revalidatePath("/", "layout")

export function generateStaticParams() {
  return SERVICES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const [{ slug }, content] = await Promise.all([params, getContent()]);
  const s = servicesWith(content.services).find((x) => x.slug === slug);
  return s ? { title: s.title, description: s.intro } : {};
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, content] = await Promise.all([params, getContent()]);
  // texts as edited in the admin (Content, Service pages); empty fields keep the built-in copy
  const all = servicesWith(content.services);
  const service = all.find((x) => x.slug === slug);
  if (!service) notFound();
  const { catalog, products } = await getProductsForPage(service.slug);
  const related = all.filter((s) => s.menu === service.menu && s.slug !== service.slug).slice(0, 3);

  return (
    <>
      {/* hero */}
      <section className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="glow-brand pointer-events-none absolute -top-40 left-1/3 h-96 w-96 max-w-[75vw]" aria-hidden />
        <div className="relative mx-auto max-w-4xl px-4 pt-14 pb-12 text-center sm:px-6 lg:pt-20">
          <nav className="animate-fade-up text-xs text-ink-dim" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-heading">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-ink">{service.menu}</span>
            <span className="mx-2">/</span>
            <span className="text-heading">{service.title}</span>
          </nav>
          <h1 className="animate-fade-up mt-5 text-4xl leading-tight font-extrabold tracking-tight text-heading sm:text-5xl" style={{ animationDelay: "80ms" }}>
            {service.headline}
          </h1>
          <p className="animate-fade-up mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-dim sm:text-lg" style={{ animationDelay: "160ms" }}>
            {service.intro}
          </p>
          <ul className="animate-fade-up mx-auto mt-10 grid max-w-3xl gap-3 text-left sm:grid-cols-2 lg:grid-cols-3" style={{ animationDelay: "240ms" }}>
            {service.points.map((pt) => (
              <li key={pt} className="flex items-center gap-3 rounded-xl border border-white/10 bg-surface px-4 py-3 text-sm text-ink">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-good/15 text-good">
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden>
                    <path d="M5 10.5l3.2 3.2L15 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {pt}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* plans or quote */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {products.length ? (
          <>
            <h2 className="sr-only">{service.title} plans</h2>
            <PlanGrid products={products} currencies={catalog.currencies} />
            <p className="mt-8 text-center text-xs text-ink-dim">
              Prices in Taka, straight from our billing system. No setup fees unless shown. 7-day money-back on shared and reseller hosting.
            </p>
          </>
        ) : (
          <div className="rounded-3xl border border-white/10 bg-surface p-8 text-center sm:p-12">
            <h2 className="text-2xl font-extrabold text-heading">{service.quote ? "Get a custom quote" : "Talk to us about this service"}</h2>
            <p className="mx-auto mt-3 max-w-xl text-ink-dim">
              {service.quote
                ? "Every build is different. Tell us what you need and our team will reply with options and pricing."
                : "Plans for this service are being set up. Our sales team can help you right now."}
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href={`/contact?subject=${encodeURIComponent(service.title)}`} className="btn btn-primary">Contact sales</Link>
              <a href={`tel:${content.contact.phone}`} className="btn btn-ghost">{content.contact.phone}</a>
            </div>
          </div>
        )}
      </section>

      {/* related services */}
      {related.length ? (
        <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-extrabold tracking-tight text-heading">You might also need</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.slug}
                href={`/${r.slug}`}
                className="spot group rounded-2xl border border-white/10 bg-surface p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40"
              >
                <p className="font-bold text-heading">{r.title}</p>
                <p className="mt-1 text-sm text-ink-dim">{r.short}</p>
                <p className="mt-3 text-sm font-semibold text-accent">
                  Learn more <span className="inline-block transition-transform group-hover:translate-x-1">→</span>
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <CtaBand phone={content.contact.phone} subject={service.title} />
    </>
  );
}
