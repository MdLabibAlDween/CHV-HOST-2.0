import Link from "next/link";
import { SERVICES } from "@/lib/services";
import { BrandLogo } from "./LogoMark";
import { HeaderAccount } from "./HeaderAccount";
import { MobileDrawer } from "./MobileDrawer";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { NavLink } from "./NavLink";

/** the site sells three VPS types (plus domains); the mobile drawer groups them */
const MENUS = ["VPS & RDP"] as const;

export function Header({ announcement }: { announcement?: { text: string; href: string } | null }) {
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
                links: SERVICES.filter((s) => s.menu === m).map((s) => ({ href: `/${s.slug}`, title: s.title, short: s.short })),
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
            {[
              ...SERVICES.map((sv) => [`/${sv.slug}`, sv.title]),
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
