import Link from "next/link";
import { Reveal } from "./fx";
import { ContactForm } from "./ContactForm";
import type { Review, SiteContent } from "@/lib/content";

function Glyph({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold tracking-wider text-accent uppercase">{children}</p>;
}

/* ---------- infrastructure and network ---------- */

const SPECS = [
  ["NVMe SSD storage", "Every hosting plan runs on NVMe drives."],
  ["LiteSpeed + LSCache", "Faster PHP and WordPress than Apache."],
  ["CloudLinux isolation", "Your site's resources are kept separate from neighbours."],
  ["cPanel / WHM", "The control panel you already know."],
  ["DDoS protection", "Attack traffic is filtered before it reaches your site."],
  ["Daily backups", "Files and databases, restorable from cPanel."],
];

/** Abstract diagram of how traffic reaches a site: BDIX for local visitors, an uplink for the rest. */
function NetworkDiagram() {
  return (
    <svg viewBox="0 0 520 340" className="h-auto w-full" role="img" aria-labelledby="net-title">
      <title id="net-title">Visitors in Bangladesh reach your site through the BDIX exchange; visitors abroad through the international uplink.</title>
      <defs>
        <linearGradient id="net-g" x1="0" x2="1">
          <stop offset="0" stopColor="var(--brand-primary)" />
          <stop offset="1" stopColor="var(--brand-secondary)" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="var(--line)" strokeWidth="1">
        {Array.from({ length: 11 }, (_, i) => (
          <path key={`v${i}`} d={`M${20 + i * 48} 10v320`} />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <path key={`h${i}`} d={`M10 ${20 + i * 50}h500`} />
        ))}
      </g>
      {/* links */}
      <g fill="none" strokeWidth="2.5" strokeLinecap="round">
        <path d="M110 90 C 190 90, 200 170, 260 170" stroke="url(#net-g)" className="net-flow" />
        <path d="M110 250 C 190 250, 200 170, 260 170" stroke="url(#net-g)" className="net-flow" style={{ animationDelay: "-1s" }} />
        <path d="M260 170 C 330 170, 340 170, 410 170" stroke="url(#net-g)" strokeWidth="3.5" className="net-flow" style={{ animationDelay: "-0.5s" }} />
      </g>
      {/* nodes */}
      <g fontFamily="var(--font-geist), sans-serif">
        <g>
          <rect x="30" y="66" width="140" height="48" rx="12" fill="var(--surface)" stroke="var(--line)" />
          <circle cx="54" cy="90" r="6" fill="var(--good)" />
          <text x="68" y="86" fontSize="13" fontWeight="700" fill="var(--heading)">BDIX exchange</text>
          <text x="68" y="102" fontSize="10.5" fill="var(--ink-dim)">Visitors in Bangladesh</text>
        </g>
        <g>
          <rect x="30" y="226" width="140" height="48" rx="12" fill="var(--surface)" stroke="var(--line)" />
          <circle cx="54" cy="250" r="6" fill="var(--brand-secondary)" />
          <text x="68" y="246" fontSize="13" fontWeight="700" fill="var(--heading)">Global uplink</text>
          <text x="68" y="262" fontSize="10.5" fill="var(--ink-dim)">Visitors worldwide</text>
        </g>
        <g>
          <circle cx="260" cy="170" r="34" fill="var(--surface)" stroke="url(#net-g)" strokeWidth="2" />
          <path d="M246 162h28M246 178h28" stroke="var(--heading)" strokeWidth="2.5" strokeLinecap="round" />
          <text x="260" y="226" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--heading)">DDoS filter</text>
        </g>
        <g>
          <rect x="400" y="110" width="100" height="120" rx="14" fill="var(--surface)" stroke="url(#net-g)" strokeWidth="2" />
          {[130, 160, 190].map((y) => (
            <g key={y}>
              <rect x="414" y={y} width="72" height="20" rx="5" fill="var(--page)" stroke="var(--line)" />
              <circle cx="474" cy={y + 10} r="3" fill="var(--good)" />
            </g>
          ))}
          <text x="450" y="252" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--heading)">Your server</text>
        </g>
      </g>
    </svg>
  );
}

export function NetworkShowcase() {
  return (
    <section className="relative overflow-hidden border-y border-white/10 py-20" aria-labelledby="infra-title">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="glow-brand pointer-events-none absolute top-10 -right-20 h-80 w-96 max-w-[70vw] opacity-60" aria-hidden />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <Reveal>
          <Eyebrow>Infrastructure</Eyebrow>
          <h2 id="infra-title" className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
            Built on a network made for <span className="grad-text">Bangladesh</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-dim sm:text-lg">
            Local visitors reach your site through BDIX, Bangladesh&apos;s internet exchange, while an international uplink serves the rest of the world.
          </p>
          <dl className="mt-8 grid gap-x-6 gap-y-5 sm:grid-cols-2">
            {SPECS.map(([t, d]) => (
              <div key={t} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-good/15 text-good">
                  <Glyph d="M5 12.5l4.5 4.5L19 7.5" className="h-3.5 w-3.5" />
                </span>
                <div>
                  <dt className="text-sm font-semibold text-heading">{t}</dt>
                  <dd className="mt-0.5 text-sm text-ink-dim">{d}</dd>
                </div>
              </div>
            ))}
          </dl>
        </Reveal>
        <Reveal delay={120}>
          <div className="rounded-3xl border border-white/10 bg-surface/70 p-4 sm:p-6">
            <NetworkDiagram />
            <p className="mt-2 text-center text-xs text-ink-dim">Simplified diagram of how traffic reaches a CHV Host server.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------- free migration ---------- */

const MOVE_STEPS = [
  ["Send the request", "Tell us which site to move. No passwords here."],
  ["We copy everything", "Files, databases and email, while your site stays online."],
  ["You check it", "Preview the copy on our servers before anything changes."],
  ["Switch when ready", "Point your domain to us; we help with the DNS."],
];

export function MigrationSection({ migration }: { migration: SiteContent["migration"] }) {
  if (!migration.enabled) return null;
  return (
    <section id="migration" className="mx-auto max-w-7xl scroll-mt-28 px-4 py-20 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-transparent p-px [background:linear-gradient(120deg,var(--brand-primary),var(--brand-secondary))_border-box]">
        <div className="relative grid gap-10 overflow-hidden rounded-[calc(1.5rem-1px)] bg-surface px-5 py-10 sm:px-10 lg:grid-cols-2 lg:py-12">
          <div className="pointer-events-none absolute inset-0 bg-linear-to-br from-primary/15 via-transparent to-secondary/10" aria-hidden />
          <div className="relative">
            <Eyebrow>Free migration</Eyebrow>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">We move your website for you</h2>
            <p className="mt-4 text-ink-dim">
              Free for <span className="font-semibold text-heading">{migration.eligible}</span>. Our team does the copying; your current site keeps running until you switch.
            </p>
            <ol className="mt-8 space-y-5">
              {MOVE_STEPS.map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-secondary text-sm font-bold text-white">{i + 1}</span>
                  <div>
                    <p className="font-semibold text-heading">{t}</p>
                    <p className="text-sm text-ink-dim">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative rounded-2xl border border-white/10 bg-page/50 p-5 sm:p-6">
            <h3 className="mb-5 text-lg font-bold text-heading">Request a migration</h3>
            <ContactForm migration />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- reviews (only real, approved ones) ---------- */

function Stars({ n }: { n: number }) {
  return (
    <span className="flex gap-0.5 text-[#fbbf24]" aria-label={`${n} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} viewBox="0 0 20 20" className="h-4 w-4" fill={i < n ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2" aria-hidden>
          <path d="m10 2 2.5 5.1 5.5.8-4 3.9.9 5.5L10 14.7l-4.9 2.6.9-5.5-4-3.9 5.5-.8z" />
        </svg>
      ))}
    </span>
  );
}

export function ReviewsSection({ reviews }: { reviews: Review[] }) {
  const shown = reviews.filter((r) => r.approved).slice(0, 6);
  if (!shown.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="reviews-title">
      <Reveal className="mx-auto max-w-2xl text-center">
        <Eyebrow>Reviews</Eyebrow>
        <h2 id="reviews-title" className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">What our customers say</h2>
      </Reveal>
      <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((r, i) => (
          <Reveal key={r.id} delay={i * 50}>
            <figure className="flex h-full flex-col rounded-2xl border border-white/10 bg-surface p-6">
              <Stars n={Math.max(1, Math.min(5, Math.round(r.rating)))} />
              <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-ink">&ldquo;{r.text}&rdquo;</blockquote>
              <figcaption className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                <span>
                  <span className="block text-sm font-semibold text-heading">{r.name}</span>
                  <span className="block text-xs text-ink-dim">{r.service}{r.date ? ` · ${r.date}` : ""}</span>
                </span>
                {r.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-good/15 px-2.5 py-1 text-[11px] font-semibold text-good">
                    <Glyph d="M5 12.5l4.5 4.5L19 7.5" className="h-3 w-3" />
                    Verified customer
                  </span>
                ) : null}
              </figcaption>
            </figure>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ---------- support experience ---------- */

export function SupportSection({ content }: { content: SiteContent }) {
  const { contact, support } = content;
  const channels = [
    { icon: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z", title: "Call us", text: contact.phone, href: `tel:${contact.phone}` },
    { icon: "M4 6h16v12H4zM4 7l8 6 8-6", title: "Email", text: contact.email, href: `mailto:${contact.email}` },
    { icon: "M4 5h16v11H8l-4 4zM8 9h8M8 12h5", title: "Support ticket", text: "Track every reply in your account", href: "/account/tickets" },
    ...(contact.whatsapp
      ? [{ icon: "M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9.5c.5 2 2.5 4 4.5 4.5l1-1 2 1c-.3 1.2-1.3 2-2.5 2A6 6 0 0 1 8 10c0-1.2.8-2.2 2-2.5l1 2z", title: "WhatsApp", text: contact.whatsapp, href: `https://wa.me/${contact.whatsapp.replace(/\D/g, "").replace(/^0/, "880")}` }]
      : []),
  ];
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="support-title">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <Reveal>
          <Eyebrow>Support</Eyebrow>
          <h2 id="support-title" className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">Real people, ready to help</h2>
          <p className="mt-4 text-ink-dim">Talk to our own team in Bengali or English, whether it&apos;s a quick question or a server problem.</p>
          <dl className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-surface p-5">
              <dt className="text-xs font-semibold tracking-wider text-ink-dim uppercase">Hours</dt>
              <dd className="mt-1 font-semibold text-heading">{support.hours}</dd>
            </div>
            <div className="rounded-2xl border border-white/10 bg-surface p-5">
              <dt className="text-xs font-semibold tracking-wider text-ink-dim uppercase">Response</dt>
              <dd className="mt-1 font-semibold text-heading">{support.response}</dd>
            </div>
          </dl>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2">
          {channels.map((c, i) => (
            <Reveal key={c.title} delay={i * 50}>
              <Link href={c.href} className="group flex h-full items-start gap-4 rounded-2xl border border-white/10 bg-surface p-5 transition hover:-translate-y-0.5 hover:border-primary/40">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary to-secondary text-white">
                  <Glyph d={c.icon} />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-heading group-hover:text-accent">{c.title}</span>
                  <span className="block truncate text-sm text-ink-dim">{c.text}</span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
