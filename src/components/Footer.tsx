import Link from "next/link";
import type { SiteContent } from "@/lib/content";
import { BrandLogo } from "./LogoMark";

/* Social icon paths from simple-icons (CC0). LinkedIn is not in that set, so it uses a simple "in" mark. */
const SOCIAL: Record<string, { label: string; path?: string }> = {
  facebook: {
    label: "Facebook",
    path: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
  },
  x: {
    label: "X",
    path: "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
  },
  linkedin: { label: "LinkedIn" },
  youtube: {
    label: "YouTube",
    path: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
  },
};

const GROUPS: { title: string; links: [string, string][] }[] = [
  {
    title: "Services",
    links: [
      ["Web Hosting", "/web-hosting"],
      ["BDIX Hosting", "/bdix-hosting"],
      ["Turbo Hosting", "/turbo-hosting"],
      ["Reseller Hosting", "/reseller-hosting"],
      ["VPS & RDP", "/bdix-vps"],
      ["Windows VPS", "/windows-rdp"],
      ["Managed VPS", "/managed-vps"],
    ],
  },
  {
    title: "Company",
    links: [
      ["Pricing", "/pricing"],
      ["Domains", "/domains"],
      ["Dedicated Server", "/dedicated-server"],
      ["Licenses", "/license"],
      ["Contact Us", "/contact"],
    ],
  },
  {
    title: "Support",
    links: [
      ["Submit a Ticket", "/account/tickets"],
      ["My Account", "/account"],
      ["Log in", "/login"],
      ["Create Account", "/register"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Privacy Policy", "/privacy"],
      ["Terms of Service", "/terms"],
      ["Refund Policy", "/refund-policy"],
    ],
  },
];

function Icon({ d }: { d: string }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-accent">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={d} />
      </svg>
    </span>
  );
}

export function Footer({ content }: { content: SiteContent }) {
  const socials = Object.entries(content.social).filter(([, url]) => url);
  const contact = [
    { href: `mailto:${content.contact.email}`, text: content.contact.email, d: "M4 6h16v12H4zM4 7l8 6 8-6" },
    { href: `tel:${content.contact.phone}`, text: content.contact.phone, d: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" },
    { href: undefined, text: content.contact.address, d: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" },
  ];

  return (
    <footer className="dark-surface relative mt-28 overflow-hidden border-t border-line bg-[#070d1a]">

      <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-14 sm:px-6 lg:grid-cols-3 lg:py-16">
        {/* brand + contact */}
        <div>
          <Link href="/" className="inline-block" aria-label="CHV Host home">
            <BrandLogo onDark className="h-16 w-auto" />
          </Link>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-ink-dim">
            Fast, secure and affordable web hosting, BDIX hosting, VPS and domains for Bangladesh, with real people on support 24/7 in Bengali and English.
          </p>
          <ul className="mt-6 space-y-3 text-sm">
            {contact.map((c) => (
              <li key={c.text} className="flex items-center gap-3">
                <Icon d={c.d} />
                {c.href ? (
                  <a href={c.href} className="text-ink hover:text-accent">{c.text}</a>
                ) : (
                  <span className="text-ink">{c.text}</span>
                )}
              </li>
            ))}
          </ul>
          {socials.length ? (
            <div className="mt-6 flex gap-2.5">
              {socials.map(([name, url]) => {
                const s = SOCIAL[name];
                return (
                  <a
                    key={name}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s?.label ?? name}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2 text-ink transition hover:border-cyan-300/60 hover:bg-blue-600 hover:text-white"
                  >
                    {s?.path ? (
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
                        <path d={s.path} />
                      </svg>
                    ) : (
                      <span className="text-xs font-bold">in</span>
                    )}
                  </a>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* link groups: 2 columns on phones, 4 on desktop */}
        <div className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
            {GROUPS.map((g) => (
              <nav key={g.title} aria-label={g.title}>
                <p className="font-display text-sm font-bold text-heading">{g.title}</p>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {g.links.map(([label, href]) => (
                    <li key={href}>
                      <Link href={href} className="text-ink-dim transition hover:text-accent">{label}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>

          {/* trust badges */}
          <div className="mt-10 flex flex-wrap gap-3">
            {[
              ["24/7", "Human support"],
              [content.stats.uptime, "Uptime target"],
            ].map(([v, l]) => (
              <div key={l} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-2.5">
                <span className="led" aria-hidden />
                <span className="font-mono text-sm font-bold text-heading">{v}</span>
                <span className="text-xs text-ink-dim">{l}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* payment methods strip + bottom bar */}
      <div className="relative border-t border-line">
        <div className="mx-auto max-w-7xl px-5 pt-8 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/payments/pay-with-eps.png"
            width={1600}
            height={286}
            loading="lazy"
            alt="Pay with Visa, Mastercard, American Express, DBBL Nexus, UnionPay, Rocket, OK Wallet, Tap, Meghna Pay, Islami Bank M Cash, Upay, CellFin — Verified by EPS"
            className="h-auto w-full rounded-xl bg-white"
          />
        </div>
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 py-6 sm:px-6 md:flex-row">
          <p className="text-center text-xs text-ink-dim md:text-left">© {new Date().getFullYear()} CHV Host. All rights reserved.</p>
          <p className="text-center text-xs text-ink-dim">
            Payments by <span className="font-semibold text-ink">ZiniPay</span> &amp; <span className="font-semibold text-ink">EPS</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
