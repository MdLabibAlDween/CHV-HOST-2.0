import Link from "next/link";
import { PaymentLogos } from "./PaymentLogos";
import { Reveal } from "./fx";

function Glyph({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const ICON = {
  server: "M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  users: "M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-1a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 6.6",
  cloud: "M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z",
  network: "M12 3v4M5 21v-4h14v4M12 7a2 2 0 1 0 0 0zM12 11v6M5 17v-2h14v2",
  disk: "M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  lock: "M6 11V8a6 6 0 1 1 12 0v3M5 11h14v10H5z",
  shield: "M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6z",
  backup: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  headset: "M4 14v-2a8 8 0 0 1 16 0v2M4 14a2 2 0 0 0 2 2h1v-5H6a2 2 0 0 0-2 2zm16 0a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2z",
  panel: "M3 5h18v14H3zM3 9h18M7 13h4M7 16h7",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  check: "M5 12.5l4.5 4.5L19 7.5",
};

/** Brand-gradient icon tile, as on the current site. */
function IconTile({ d }: { d: string }) {
  return (
    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-linear-to-br from-primary to-secondary text-white shadow-sm">
      <Glyph d={d} />
    </span>
  );
}

/** Centred section title with a one-line subtitle. */
export function SectionTitle({ eyebrow, title, sub }: { eyebrow?: string; title: React.ReactNode; sub?: string }) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      {eyebrow ? <p className="text-sm font-semibold tracking-wider text-accent uppercase">{eyebrow}</p> : null}
      <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">{title}</h2>
      {sub ? <p className="mt-4 text-base leading-relaxed text-ink-dim sm:text-lg">{sub}</p> : null}
    </Reveal>
  );
}

/* ---------- stats band ---------- */

export function StatsBand({ stats }: { stats: [string, string][] }) {
  return (
    <section className="border-y border-white/10 bg-white/[0.02]" aria-label="Company statistics">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        {stats.map(([v, l]) => (
          <div key={l} className="text-center">
            <p className="grad-text text-3xl font-extrabold tracking-tight sm:text-4xl">{v}</p>
            <p className="mt-1.5 text-xs font-medium tracking-wider text-ink-dim uppercase">{l}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- "Everything you need" services grid (Pipra-style layout, premium tones) ---------- */

/* corner illustrations, drawn in each card's accent colour */
function ArtServer() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden>
      {[8, 34, 60].map((y) => (
        <g key={y}>
          <rect x="6" y={y} width="108" height="20" rx="5" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeOpacity="0.4" />
          <rect x="16" y={y + 8} width="40" height="4" rx="2" fill="currentColor" fillOpacity="0.35" />
          <circle cx="92" cy={y + 10} r="3" fill="currentColor" />
          <circle cx="102" cy={y + 10} r="3" fill="#34d399" />
        </g>
      ))}
    </svg>
  );
}
function ArtGlobe() {
  return (
    <svg viewBox="0 0 120 100" className="h-full w-full" aria-hidden>
      <g fill="none" stroke="currentColor" strokeOpacity="0.45">
        <circle cx="55" cy="50" r="42" />
        <ellipse cx="55" cy="50" rx="18" ry="42" />
        <ellipse cx="55" cy="50" rx="42" ry="14" />
        <path d="M13 50h84M55 8v84" />
      </g>
      <rect x="68" y="70" width="48" height="18" rx="9" fill="currentColor" />
      <text x="92" y="83" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0b1220">.com</text>
    </svg>
  );
}
function ArtGauge() {
  return (
    <svg viewBox="0 0 120 80" className="h-full w-full" aria-hidden>
      <path d="M14 70a46 46 0 0 1 92 0" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="10" strokeLinecap="round" />
      <path d="M14 70a46 46 0 0 1 80-31" fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
      <path d="M60 70 88 42" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
      <circle cx="60" cy="70" r="6" fill="#e2e8f0" />
    </svg>
  );
}
function ArtTree() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden>
      <g stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" fill="none">
        <path d="M60 22v20M24 42h72M24 42v18M60 42v18M96 42v18" />
      </g>
      <circle cx="60" cy="14" r="10" fill="currentColor" />
      {[24, 60, 96].map((x) => (
        <rect key={x} x={x - 11} y="60" width="22" height="18" rx="4" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeOpacity="0.55" />
      ))}
    </svg>
  );
}
function ArtCloud() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden>
      <path d="M38 46a16 16 0 1 1 3-31.6A20 20 0 0 1 80 20a13 13 0 0 1 2 26z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeOpacity="0.6" strokeWidth="2" />
      {[56, 68, 80].map((y) => (
        <rect key={y} x="30" y={y} width="60" height="8" rx="4" fill="currentColor" fillOpacity={y === 56 ? 0.6 : 0.3} />
      ))}
    </svg>
  );
}

function ArtNetwork() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden>
      <g stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.6" fill="none">
        <path d="M60 45 22 18M60 45l38-27M60 45 22 72M60 45l38 27M22 18v54M98 18v54" />
      </g>
      <circle cx="60" cy="45" r="11" fill="currentColor" />
      {[[22, 18], [98, 18], [22, 72], [98, 72]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="6" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeOpacity="0.7" />
      ))}
    </svg>
  );
}
function ArtWindows() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden>
      <rect x="10" y="8" width="100" height="66" rx="7" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeOpacity="0.45" />
      <g fill="currentColor">
        <path d="M44 26l14-2v14H44zM61 23.6l17-2.4v17H61zM44 41h14v14l-14-2zM61 41h17v17l-17-2.4z" fillOpacity="0.8" />
      </g>
      <rect x="44" y="78" width="32" height="5" rx="2.5" fill="currentColor" fillOpacity="0.35" />
    </svg>
  );
}

interface GridItem {
  slug: string;
  title: string;
  text: string;
  bullets: string[];
  cta: string;
  href: string;
  icon: string;
  art: () => React.ReactElement;
  tint: string;
  accent: string;
  /** only shown when this page has products in WHMCS */
  optional?: boolean;
}

const SERVICES_GRID: GridItem[] = [
  { slug: "web-hosting", title: "Web Hosting", text: "Start or move your website to fast NVMe hosting with LiteSpeed and free SSL.", bullets: ["cPanel + LiteSpeed", "Free SSL and daily backups"], cta: "Get started", href: "/web-hosting", icon: ICON.server, art: ArtServer, tint: "from-primary/22", accent: "text-accent" },
  { slug: "domains", title: "Domain Names", text: "Find and register the perfect .com, .xyz or .shop name for your brand in minutes.", bullets: [".com, .net, .xyz and more", "Clear renewal prices"], cta: "Search domains", href: "/domains", icon: ICON.globe, art: ArtGlobe, tint: "from-secondary/18", accent: "text-secondary" },
  { slug: "bdix-hosting", title: "BDIX Hosting", text: "Local routes for visitors in Bangladesh, plus a global uplink.", bullets: ["Lower latency in BD", "International uplink"], cta: "View plans", href: "/bdix-hosting", icon: ICON.network, art: ArtNetwork, tint: "from-[#3b82f6]/18", accent: "text-[#60a5fa]" },
  { slug: "turbo-hosting", title: "Turbo Hosting", text: "More CPU and tuned LiteSpeed cache for busy sites and online shops.", bullets: ["Extra CPU and RAM", "LSCache tuned"], cta: "View plans", href: "/turbo-hosting", icon: ICON.bolt, art: ArtGauge, tint: "from-[#10b981]/16", accent: "text-[#34d399]" },
  { slug: "reseller-hosting", title: "Reseller Hosting", text: "Launch your own hosting brand with WHM and white-label panels.", bullets: ["Full WHM control", "Custom nameservers"], cta: "Get started", href: "/reseller-hosting", icon: ICON.users, art: ArtTree, tint: "from-[#f59e0b]/14", accent: "text-[#fbbf24]" },
  { slug: "bdix-vps", title: "VPS & RDP", text: "Virtual servers on BDIX with full root access and the operating system you choose.", bullets: ["Linux or Windows", "Ready minutes after payment"], cta: "Explore VPS", href: "/bdix-vps", icon: ICON.cloud, art: ArtCloud, tint: "from-[#6366f1]/18", accent: "text-[#a5b4fc]" },
  { slug: "windows-rdp", title: "Windows VPS", text: "Windows Server with administrator access, ready over Remote Desktop.", bullets: ["Remote Desktop (RDP)", "Administrator access"], cta: "View Windows plans", href: "/windows-rdp", icon: ICON.panel, art: ArtWindows, tint: "from-[#0ea5e9]/16", accent: "text-[#7dd3fc]" },
  { slug: "dedicated-server", title: "Dedicated Servers", text: "A whole physical server for heavy workloads, with no neighbours.", bullets: ["Dedicated hardware", "Full control"], cta: "View servers", href: "/dedicated-server", icon: ICON.disk, art: ArtServer, tint: "from-[#a855f7]/14", accent: "text-[#d8b4fe]", optional: true },
];

/* 12-column bento: two big cards, then rows of three or two */
function spans(count: number): string[] {
  const out = ["lg:col-span-7", "lg:col-span-5"];
  let left = count - 2;
  while (left > 0) {
    const row = left === 4 ? 2 : Math.min(3, left);
    for (let i = 0; i < row; i++) out.push(row === 3 ? "lg:col-span-4" : row === 2 ? "lg:col-span-6" : "lg:col-span-12");
    left -= row;
  }
  return out;
}

export function ServicesGrid({ available }: { available: string[] }) {
  const items = SERVICES_GRID.filter((s) => !s.optional || available.includes(s.slug));
  const span = spans(items.length);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Reveal className="max-w-2xl">
          <p className="text-sm font-semibold tracking-wider text-accent uppercase">What we offer</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">
            Everything you need to <span className="grad-text">succeed online</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-dim sm:text-lg">From fast hosting to your own domain name, every service your website needs, in one place and billed in Taka.</p>
        </Reveal>
        <Link href="/pricing" className="btn btn-primary">
          Explore all services
          <Glyph d={ICON.arrow} className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
        {items.map((s, i) => {
          const Art = s.art;
          const big = i < 2;
          return (
            <Reveal key={s.title} delay={i * 60} className={`${span[i]} ${big ? "sm:col-span-2" : ""}`}>
              <Link
                href={s.href}
                className={`spot group relative flex h-full min-h-[230px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-linear-to-br ${s.tint} via-surface to-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:border-white/20 hover:shadow-xl hover:shadow-black/30 sm:p-8 ${big ? "lg:min-h-[270px]" : ""}`}
              >
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 ${s.accent}`}>
                  <Glyph d={s.icon} />
                </span>
                <h3 className={`mt-5 font-bold text-heading ${big ? "text-2xl" : "text-xl"}`}>{s.title}</h3>
                <p className="mt-2 max-w-[19rem] text-sm leading-relaxed text-ink-dim">{s.text}</p>
                <ul className="mt-4 mb-6 space-y-1.5">
                  {s.bullets.map((b) => (
                    <li key={b} className="flex items-center gap-2 text-[13px] text-ink">
                      <Glyph d={ICON.check} className={`h-3.5 w-3.5 ${s.accent}`} />
                      {b}
                    </li>
                  ))}
                </ul>
                <span className="mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold tracking-wide text-[#0b1220] uppercase shadow-lg transition-all group-hover:gap-3">
                  {s.cta}
                  <Glyph d={ICON.arrow} className="h-3.5 w-3.5" />
                </span>
                <span className={`pointer-events-none absolute right-5 bottom-5 opacity-70 transition duration-500 group-hover:scale-105 group-hover:opacity-100 ${s.accent} ${big ? "h-24 w-32 sm:h-28 sm:w-40" : "h-20 w-28"} hidden sm:block`}>
                  <Art />
                </span>
              </Link>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- why choose us ---------- */

const WHY = [
  { icon: ICON.disk, title: "NVMe SSD storage", text: "Every plan runs on NVMe drives, several times faster than regular SSDs." },
  { icon: ICON.bolt, title: "LiteSpeed web server", text: "LiteSpeed and LSCache make PHP and WordPress sites load faster." },
  { icon: ICON.lock, title: "Free SSL", text: "HTTPS is enabled automatically on every website you host." },
  { icon: ICON.backup, title: "Daily backups", text: "Your files and databases are backed up daily, restorable from cPanel." },
  { icon: ICON.shield, title: "DDoS protection", text: "Cloudflare CDN and DDoS protection keep your site online." },
  { icon: ICON.network, title: "BDIX connectivity", text: "Local routes inside Bangladesh, plus an international uplink." },
  { icon: ICON.panel, title: "cPanel included", text: "The control panel you already know, with one-click installers." },
  { icon: ICON.headset, title: "24/7 local support", text: "Real people help you in Bengali and English, any time." },
];

export function WhyGrid() {
  return (
    <div>
      <SectionTitle eyebrow="Why CHV Host" title="Everything your website needs to thrive" sub="Infrastructure, security and support, handled so you can focus on building." />
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {WHY.map((f, i) => (
          <Reveal key={f.title} delay={i * 40}>
            <div className="spot h-full rounded-2xl border border-white/10 bg-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40">
              <IconTile d={f.icon} />
              <h3 className="mt-4 text-base font-bold text-heading">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-dim">{f.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

/* ---------- infrastructure + payments strip ---------- */

const INFRA = ["NVMe SSD", "LiteSpeed", "CloudLinux", "cPanel / WHM", "Cloudflare CDN", "DDoS protection", "Daily backups", "BDIX network"];

export function InfraStrip() {
  return (
    <section className="border-y border-white/10 bg-white/[0.02] py-12" aria-labelledby="infra-heading">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:px-8">
        <h2 id="infra-heading" className="text-xl font-extrabold text-heading sm:text-2xl">Enterprise-grade infrastructure</h2>
        <ul className="flex flex-wrap justify-center gap-2.5">
          {INFRA.map((item) => (
            <li key={item} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-surface px-4 py-2 text-sm font-semibold text-ink">
              <Glyph d={ICON.check} className="h-4 w-4 text-good" />
              {item}
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto mt-8 flex max-w-7xl flex-col items-center gap-3 px-4 sm:flex-row sm:justify-center sm:px-6">
        <span className="text-sm text-ink-dim">Pay with</span>
        <PaymentLogos className="justify-center" />
      </div>
    </section>
  );
}

/* ---------- FAQ ---------- */


export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="mx-auto max-w-3xl divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-surface">
      {items.map(({ q, a }) => (
        <details key={q} id={`faq-${q.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60)}`} className="group scroll-mt-28 px-6 py-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-semibold text-heading">
            {q}
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 text-accent transition group-open:rotate-45">+</span>
          </summary>
          <p className="mt-3 text-sm leading-relaxed text-ink-dim">{a}</p>
        </details>
      ))}
    </div>
  );
}
