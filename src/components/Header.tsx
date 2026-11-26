import Link from "next/link";
import { SERVICES, type ServicePage } from "@/lib/services";
import { BrandLogo } from "./LogoMark";
import { HeaderAccount } from "./HeaderAccount";
import { MobileDrawer } from "./MobileDrawer";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { MenuTrigger, NavLink } from "./NavLink";

const MENUS = ["Hosting", "VPS & RDP", "Servers"] as const;

/* one line icon per service (24px stroke icons) */
const ICONS: Record<string, string> = {
  "web-hosting": "M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01",
  "bdix-hosting": "M13 2 4 14h7l-1 8 9-12h-7z",
  "turbo-hosting": "M5 16a7 7 0 1 1 14 0M12 16l4-4M4 20h16",
  "wordpress-hosting": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5 8l5 12 2-6 2 6 5-12M3.5 8h17",
  "reseller-hosting": "M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-1a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 6.6",
  "bdix-vps": "M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z",
  "managed-vps": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  "windows-rdp": "M3 5l8-1v7.5H3zM13 3.7 21 3v8.5h-8zM3 12.5h8V20l-8-1zM13 12.5h8V21l-8-1.2z",
  "dedicated-server": "M5 3h14v18H5zM9 7h6M9 11h6M12 17h.01",
  license: "M15 7a4 4 0 1 1-4.9 3.9L3 18v3h3l1-1v-2h2v-2h2l1.1-1.1A4 4 0 0 1 15 7zM16.5 8.5h.01",
  ivac: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
};

function MenuIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function Header({
  announcement,
  services = SERVICES,
}: {
  announcement?: { text: string; href: string } | null;
  /** service list with the admin's titles applied */
  services?: ServicePage[];
}) {
  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      {announcement?.text ? (
        <a
          href={announcement.href || "#"}
          className="mx-auto mb-2 block max-w-7xl rounded-full bg-linear-to-r from-blue-600 to-blue-400 px-4 py-2 text-center text-sm font-medium text-white shadow-lg"
        >
          {announcement.text}
        </a>
      ) : null}
      <div className="mx-auto max-w-7xl rounded-full border border-white/15 bg-[#0b1220]/90 shadow-[0_18px_50px_-18px_rgba(0,0,0,0.7)] backdrop-blur-md">
        <nav className="flex h-[64px] items-center justify-between gap-3 pr-2 pl-2 sm:h-[72px] sm:gap-6 sm:pr-3 sm:pl-3 lg:pl-7" aria-label="Main">
          <div className="flex items-center gap-2">
            <MobileDrawer
              groups={MENUS.map((m) => ({
                title: m,
                links: services.filter((s) => s.menu === m).map((s) => ({ href: `/${s.slug}`, title: s.title, short: s.short })),
              }))}
            />
            <Link href="/" aria-label="CHV Host home" className="flex shrink-0 items-center gap-2">
              <BrandLogo onDark className="h-[42px] w-auto sm:h-[52px]" priority />
              <span className="font-display text-[15px] leading-none font-extrabold tracking-tight whitespace-nowrap text-heading lg:hidden">
                CHV Host
              </span>
            </Link>
          </div>

          <ul className="hidden items-center gap-1 lg:flex">
            {MENUS.map((menu) => (
              <li key={menu} className="group/menu relative">
                <MenuTrigger paths={services.filter((s) => s.menu === menu).map((s) => `/${s.slug}`)}>
                  {menu}
                  <svg viewBox="0 0 12 12" className="h-3 w-3 transition-transform duration-300 group-hover/menu:rotate-180 group-focus-within/menu:rotate-180" aria-hidden>
                    <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </MenuTrigger>

                {/* dropdown: fades in, drops into place and scales up; pt-3 bridges the gap so hover never breaks */}
                <div className="invisible absolute top-full left-1/2 w-[23rem] -translate-x-1/2 pt-3 opacity-0 transition-all duration-200 ease-out group-focus-within/menu:visible group-focus-within/menu:opacity-100 group-hover/menu:visible group-hover/menu:opacity-100">
                  <div className="origin-top translate-y-2 scale-[0.97] rounded-2xl border border-white/12 bg-[#111a2c] p-2.5 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)] transition-transform duration-300 ease-out group-focus-within/menu:translate-y-0 group-focus-within/menu:scale-100 group-hover/menu:translate-y-0 group-hover/menu:scale-100">
                    <p className="px-3 pt-2 pb-2 text-[11px] font-semibold tracking-[0.18em] text-ink-dim uppercase">{menu}</p>
                    {services.filter((s) => s.menu === menu).map((s, i) => (
                      <Link
                        key={s.slug}
                        href={`/${s.slug}`}
                        className="group/item flex items-center gap-3.5 rounded-xl px-3 py-2.5 transition-colors duration-200 hover:bg-white/[0.06] focus-visible:bg-white/[0.06] focus-visible:outline-none"
                        style={{ transitionDelay: `${i * 20}ms` }}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-ink-dim transition duration-200 group-hover/item:border-primary/40 group-hover/item:bg-primary/15 group-hover/item:text-accent">
                          <MenuIcon d={ICONS[s.slug] ?? ICONS["web-hosting"]} />
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 text-sm font-semibold text-heading transition-colors group-hover/item:text-accent">
                            {s.title}
                            <svg
                              viewBox="0 0 16 16"
                              className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition duration-200 group-hover/item:translate-x-0 group-hover/item:opacity-100"
                              aria-hidden
                            >
                              <path d="M3 8h9m-3.5-3.5L12 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </span>
                          <span className="block truncate text-xs text-ink-dim">{s.short}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </li>
            ))}
            {[
              ["/domains", "Domains"],
              ["/pricing", "Pricing"],
              ["/contact", "Support"],
            ].map(([href, label]) => (
              <li key={href}>
                <NavLink
                  href={href}
                  className="rounded-full px-3.5 py-2 text-sm font-medium text-ink-dim transition hover:bg-white/5 hover:text-heading"
                  activeClassName="bg-white/[0.07] !text-heading"
                >
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <ThemeSwitcher />
            <HeaderAccount />
            <Link href="/pricing" className="btn btn-primary hidden !rounded-full !px-5 !py-2.5 text-sm whitespace-nowrap [clip-path:none] sm:inline-flex lg:hidden xl:inline-flex">Get started</Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
