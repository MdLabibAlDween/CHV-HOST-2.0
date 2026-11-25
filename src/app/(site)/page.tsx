import Link from "next/link";
import { HeroTerminal } from "@/components/HeroTerminal";
import { ContactForm } from "@/components/ContactForm";
import { PlanTabs, type PlanGroup } from "@/components/PlanTabs";
import { Faq, SectionTitle, ServicesGrid, StatsBand, WhyGrid } from "@/components/HomeSections";
import { MigrationSection, NetworkShowcase, ReviewsSection, SupportSection } from "@/components/HomeExtras";
import { PlanFinder, type FinderGroup } from "@/components/PlanFinder";
import { CtaBand } from "@/components/CtaBand";
import { Reveal } from "@/components/fx";
import { getContent } from "@/lib/content";
import { getCatalog } from "@/lib/catalog";
import type { Catalog } from "@/lib/types";
import { SERVICES } from "@/lib/services";

export const revalidate = 900;

function startingPrice(catalog: Catalog, gids: number[]): string | undefined {
  const cur = catalog.currencies.find((c) => c.code === "BDT") ?? catalog.currencies[0];
  if (!cur) return undefined;
  const prices = catalog.products
    .filter((p) => gids.includes(p.gid))
    .map((p) => p.pricing[cur.code]?.monthly?.amount)
    .filter((n): n is number => typeof n === "number" && n > 0);
  if (!prices.length) return undefined;
  return `${cur.prefix}${Math.min(...prices).toLocaleString("en-US")}`;
}

function CheckCircle() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 text-good" aria-hidden>
      <circle cx="10" cy="10" r="8" fill="currentColor" fillOpacity="0.15" />
      <path d="M6.5 10.3l2.3 2.3 4.7-4.7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default async function Home() {
  const [content, catalog] = await Promise.all([getContent(), getCatalog()]);
  const hero = content.hero.slides[0];
  const [headline, highlight] = hero.title.split("|");
  const allHostingGids = SERVICES.filter((s) => s.menu === "Hosting").flatMap((s) => content.groupMap[s.slug] ?? []);
  const groups: PlanGroup[] = SERVICES.filter((s) => s.menu === "Hosting")
    .map((s) => ({
      slug: s.slug,
      title: s.title,
      short: s.short,
      products: catalog.products.filter((p) => (content.groupMap[s.slug] ?? []).includes(p.gid)),
    }))
    .filter((g) => g.products.length);
  const bdt = catalog.currencies.find((c) => c.code === "BDT") ?? catalog.currencies[0];
  const productsFor = (slug: string) => catalog.products.filter((p) => (content.groupMap[slug] ?? []).includes(p.gid));
  const available = SERVICES.filter((s) => productsFor(s.slug).length).map((s) => s.slug);
  const finderGroups: FinderGroup[] = SERVICES.filter((s) => s.menu === "Hosting" || s.slug === "bdix-vps" || s.slug === "managed-vps").map((s) => ({
    slug: s.slug,
    title: s.title,
    plans: productsFor(s.slug)
      .map((p) => ({ pid: p.pid, name: p.name, monthly: bdt ? p.pricing[bdt.code]?.monthly?.amount ?? 0 : 0 }))
      .filter((p) => p.monthly > 0),
  }));
  const startAt = startingPrice(catalog, allHostingGids);
  const faqHome = content.faq.filter((f) => f.home).slice(0, 6);

  return (
    <>
      {/* ───────── HERO ───────── */}
      <section className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="glow-brand pointer-events-none absolute -top-40 left-1/4 h-96 w-96 max-w-[75vw]" aria-hidden />
        <div className="pointer-events-none absolute right-10 -bottom-32 h-80 w-80 max-w-[70vw] rounded-full bg-secondary opacity-15 blur-[90px]" aria-hidden />

        <div className="relative mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] items-center gap-14 lg:grid-cols-2 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-2 lg:px-8 lg:pt-20 lg:pb-28">
          <div>
            <p className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold text-ink-dim">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-good" />
              </span>
              {hero.eyebrow}
            </p>
            <h1 className="animate-fade-up mt-6 text-4xl leading-tight font-extrabold tracking-tight text-heading sm:text-5xl lg:text-6xl" style={{ animationDelay: "100ms" }}>
              {headline}
              {highlight ? (
                <>
                  <br />
                  <span className="grad-text">{highlight}</span>
                </>
              ) : null}
            </h1>
            <p className="animate-fade-up mt-5 max-w-lg text-base leading-relaxed text-ink-dim sm:text-lg" style={{ animationDelay: "200ms" }}>
              {hero.text}
            </p>

            <div className="animate-fade-up mt-8 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "300ms" }}>
              <Link href={hero.href} className="btn btn-primary w-full !px-7 !py-3.5 text-sm font-bold sm:w-auto">
                {hero.cta}
                <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
                  <path d="M4 10h11m-4-4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </Link>
              <Link href="/domains" className="btn btn-ghost w-full !px-7 !py-3.5 text-sm font-bold sm:w-auto">
                <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
                  <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M13.2 13.2 17 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                Find a domain
              </Link>
            </div>

            <ul className="animate-fade-up mt-8 flex flex-wrap gap-x-6 gap-y-2" style={{ animationDelay: "400ms" }}>
              {hero.bullets.map((b) => (
                <li key={b} className="flex items-center gap-2 text-sm text-ink-dim">
                  <CheckCircle />
                  {b}
                </li>
              ))}
            </ul>
            {startAt ? (
              <p className="animate-fade-up mt-6 text-sm text-ink-dim sm:hidden" style={{ animationDelay: "450ms" }}>
                Hosting from <span className="font-bold text-heading">{startAt}</span>/month
              </p>
            ) : null}
          </div>

          <div className="animate-fade-up min-w-0 lg:pl-6" style={{ animationDelay: "250ms" }}>
            <div data-tilt>
              <HeroTerminal startingAt={startAt} />
            </div>
          </div>
        </div>
      </section>

      <StatsBand
        stats={[
          [content.stats.customers, "Happy customers"],
          [content.stats.websites, "Websites hosted"],
          [content.stats.uptime, "Uptime target"],
          [content.stats.support, "Support"],
        ]}
      />

      {/* ───────── SERVICES ───────── */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <ServicesGrid available={available} />
      </section>

      {/* ───────── PLANS ───────── */}
      <section id="plans" className="scroll-mt-28 border-t border-white/10 bg-white/[0.02] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle eyebrow="Plans" title="Plans built for every budget" sub="All plans include cPanel, LiteSpeed, free SSL, daily backups and 24/7 support." />
          <div className="mt-12">
            <PlanTabs groups={groups} currencies={catalog.currencies} />
          </div>
          <div id="plan-finder" className="mt-20 scroll-mt-28">
            <SectionTitle eyebrow="Plan finder" title="Find your perfect plan" sub="Answer five quick questions and we will suggest a plan, with the reasons behind it." />
            <div className="mt-10">
              <PlanFinder groups={finderGroups} prefix={bdt?.prefix ?? "৳"} />
            </div>
          </div>
        </div>
      </section>

      {/* ───────── DOMAIN SEARCH ───────── */}
      <section className="relative overflow-hidden border-y border-white/10 py-20">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="glow-brand pointer-events-none absolute -top-24 right-1/4 h-72 w-96 max-w-[75vw]" aria-hidden />
        <div className="relative mx-auto max-w-4xl px-4 sm:px-6">
          <SectionTitle eyebrow="Domains" title="Find your perfect domain" sub="Search .com, .net, .xyz, .shop and more, with clear registration and renewal prices in Taka." />
          <form action="/domains" className="search-bar mt-10 flex flex-col gap-3 rounded-2xl border border-white/10 bg-surface p-2.5 transition sm:flex-row sm:items-center sm:pl-5">
            <label htmlFor="home-domain" className="sr-only">Find your domain</label>
            <input
              id="home-domain"
              name="q"
              placeholder="yourbusiness.com"
              autoComplete="off"
              className="bare min-w-0 flex-1 bg-transparent px-3 py-3 text-heading placeholder:text-ink-dim/70 focus:outline-none sm:px-0 sm:text-lg"
            />
            <button className="btn btn-primary !px-8 !py-3.5">Search domain</button>
          </form>
          <ul className="mt-5 flex flex-wrap justify-center gap-2">
            {[".com", ".net", ".org", ".xyz", ".shop", ".info"].map((t) => (
              <li key={t} className="rounded-full border border-white/10 px-3 py-1 font-mono text-xs text-ink-dim">{t}</li>
            ))}
          </ul>
        </div>
      </section>

      <NetworkShowcase />

      {/* ───────── PERFORMANCE + SECURITY ───────── */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <WhyGrid />
      </section>

      <MigrationSection migration={content.migration} />
      <ReviewsSection reviews={content.reviews} />
      <SupportSection content={content} />
      {/* ───────── FAQ ───────── */}
      <section className="px-4 py-20 sm:px-6">
        <SectionTitle eyebrow="FAQ" title="Frequently asked questions" sub="Quick answers to the questions we hear most." />
        <div className="mt-10">
          <Faq items={faqHome} />
        </div>
        <p className="mt-6 text-center text-sm text-ink-dim">
          More questions? <Link href="/faq" className="font-semibold text-accent hover:underline">Browse all answers</Link>
        </p>
      </section>

      {/* ───────── CONTACT ───────── */}
      <section className="mx-auto max-w-7xl px-4 pb-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-surface">
            <div className="glow-brand pointer-events-none absolute -bottom-40 -left-20 h-96 w-96" aria-hidden />
            <div className="relative grid gap-10 px-6 py-12 sm:px-12 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <p className="text-sm font-semibold tracking-wider text-accent uppercase">Contact</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-heading">Talk to our hosting experts</h2>
                <p className="mt-4 text-ink-dim">Send a message and we reply by email, or call us. {content.support.hours}.</p>
                <div className="mt-8 space-y-3 text-sm">
                  <a href={`tel:${content.contact.phone}`} className="btn btn-primary">{content.contact.phone}</a>
                  <a href={`mailto:${content.contact.email}`} className="block text-ink-dim hover:text-heading">{content.contact.email}</a>
                </div>
              </div>
              <div id="contact" className="scroll-mt-28">
                <ContactForm />
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <CtaBand phone={content.contact.phone} title="Ready to launch your website?" text="Pick a plan in minutes, pay with bKash, Nagad, Rocket or card, and we set everything up automatically." />
    </>
  );
}
